import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { chmod, mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { FileProjectFolders } from '#backend/adapters/out/store/project-folders';
import { FileProjectServers } from '#backend/adapters/out/store/project-servers';
import { FileRecentProjects } from '#backend/adapters/out/store/recent-projects';
import { MachineDir } from '#backend/platform/files/machine-dir';
import { fixedClock } from '../support/fixed-clock';

let home: string;

beforeEach(async () => {
  home = await mkdtemp(join(tmpdir(), 'noesis-launcher-'));
});

afterEach(() => rm(home, { recursive: true, force: true }));

async function folder(path: string, files: string[] = []): Promise<string> {
  const root = join(home, path);
  await mkdir(root, { recursive: true });
  for (const file of files) {
    const at = join(root, file);
    if (file.endsWith('/')) await mkdir(at, { recursive: true });
    else await writeFile(at, file === '.noesis/settings.json' ? '{' : '');
  }
  return root;
}

describe('the folders a project can be opened from', () => {
  const folders = () => new FileProjectFolders(home);

  it('tells a checkout from a plain folder, and what it is built with', async () => {
    const java = await folder('code/payments', ['.git/', 'pom.xml']);
    const dotnet = await folder('code/discounts', ['.git/', 'Shop.sln']);
    const plain = await folder('notes', ['a.md']);

    expect(await folders().inspect(java)).toEqual({
      root: java,
      name: 'payments',
      gitCheckout: true,
      hasNoesis: false,
      scanning: 'missing',
      stack: 'java',
    });
    expect((await folders().inspect(dotnet))?.stack).toBe('dotnet');
    expect(await folders().inspect(plain)).toMatchObject({
      gitCheckout: false,
      stack: null,
    });
    expect(await folders().inspect(join(home, 'nowhere'))).toBeNull();
    expect(await folders().inspect(join(plain, 'a.md'))).toBeNull();
  });

  it('names a folder by its resolved path, however it is typed', async () => {
    const root = await folder('code/payments', ['.git/']);
    const folders = new FileProjectFolders(home);
    for (const typed of [`${root}/`, `${root}/../payments`])
      expect((await folders.inspect(typed))?.root).toBe(root);
  });

  it('says when the scanning settings are there but cannot be read', async () => {
    const broken = await folder('code/broken', [
      '.git/',
      '.noesis/',
      '.noesis/settings.json',
    ]);
    expect(await folders().inspect(broken)).toMatchObject({
      hasNoesis: true,
      scanning: 'invalid',
    });
  });

  it('lists the folders of one folder, home first, hidden ones left out', async () => {
    await folder('code/payments', ['.git/', '.noesis/']);
    await folder('code/qdoc', ['.git/']);
    await folder('code/scratch');
    await folder('code/.cache');
    await folder('code', ['readme.md']);

    const code = await folders().list(join(home, 'code'));
    expect(code).toEqual({
      path: join(home, 'code'),
      parent: home,
      folders: [
        { name: 'payments', path: join(home, 'code/payments'), kind: 'noesis' },
        { name: 'qdoc', path: join(home, 'code/qdoc'), kind: 'git' },
        { name: 'scratch', path: join(home, 'code/scratch'), kind: 'plain' },
      ],
      more: false,
    });
    expect((await folders().list(null))?.path).toBe(home);
    expect(await folders().list(join(home, 'nowhere'))).toBeNull();
  });
});

it.skipIf(process.getuid?.() === 0)(
  'treats a folder it may not read as no folder',
  async () => {
    const shut = await folder('shut', ['.git/']);
    await chmod(shut, 0o000);
    const folders = new FileProjectFolders(home);
    try {
      expect(await folders.inspect(shut)).toBeNull();
      expect(await folders.list(shut)).toBeNull();
    } finally {
      await chmod(shut, 0o755);
    }
  },
);

describe('the projects opened lately', () => {
  it('keeps the newest first, each once', async () => {
    const machine = new MachineDir(home);
    const recent = new FileRecentProjects(
      machine,
      fixedClock('2026-12-21T10:00:00.000Z'),
    );
    expect(await recent.list()).toEqual([]);
    await recent.remember({ root: '/code/a', name: 'a' });
    await recent.remember({ root: '/code/b', name: 'b' });
    await recent.remember({ root: '/code/a', name: 'a' });
    expect((await recent.list()).map(({ root }) => root)).toEqual([
      '/code/a',
      '/code/b',
    ]);
  });
});

describe('the servers running on this machine', () => {
  it('lists the ones that registered and are still alive, and forgets one that leaves', async () => {
    const servers = new FileProjectServers(new MachineDir(home), {
      executable: process.execPath,
      script: 'unused.ts',
    });
    expect(await servers.running()).toEqual([]);
    const alive = {
      root: '/code/a',
      name: 'a',
      port: 4001,
      pid: process.pid,
      startedBy: 'terminal' as const,
      startedAt: '2026-12-21T10:00:00.000Z',
    };
    servers.register(alive);
    servers.register({ ...alive, root: '/code/gone', pid: 2_147_483_000 });
    expect(await servers.running()).toEqual([alive]);
    await servers.unregister(process.pid);
    expect(await servers.running()).toEqual([]);
  });

  it('starts a server for a project and waits for it to say where it listens', async () => {
    const machine = new MachineDir(home);
    const script = join(home, 'server.ts');
    await writeFile(
      script,
      `await Bun.write(${JSON.stringify(machine.resolve('servers'))} + '/' + process.pid + '.json', JSON.stringify({ root: process.env.NOESIS_ROOT, name: 'p', port: 4999, pid: process.pid, startedBy: process.env.NOESIS_MODE === 'ui' ? 'launcher' : 'terminal', startedAt: '2026-12-21T10:00:00.000Z' }));\nsetTimeout(() => {}, 5000);\n`,
    );
    const servers = new FileProjectServers(machine, {
      executable: process.execPath,
      script,
    });
    const started = await servers.start('/code/p');
    try {
      expect(started).toMatchObject({
        root: '/code/p',
        port: 4999,
        startedBy: 'launcher',
      });
    } finally {
      if (started !== null) process.kill(started.pid);
    }
  });

  it('gives up on a server that exits before it registers', async () => {
    const script = join(home, 'exits.ts');
    await writeFile(script, 'process.exit(1);\n');
    const servers = new FileProjectServers(new MachineDir(home), {
      executable: process.execPath,
      script,
    });
    const at = Date.now();
    expect(await servers.start('/code/p')).toBeNull();
    expect(Date.now() - at).toBeLessThan(5000);
  });

  it.skipIf(process.getuid?.() === 0)(
    'forgets one whose process id now belongs to another user',
    async () => {
      const servers = new FileProjectServers(new MachineDir(home), {
        executable: process.execPath,
        script: 'unused.ts',
      });
      servers.register({
        root: '/code/a',
        name: 'a',
        port: 4001,
        pid: 1,
        startedBy: 'launcher',
        startedAt: '2026-12-21T10:00:00.000Z',
      });
      expect(await servers.running()).toEqual([]);
    },
  );
});
