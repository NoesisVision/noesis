import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { mkdtemp, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { NoesisDir } from '#backend/platform/files/noesis-dir';

let root: string;

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), 'noesis-root-'));
});

afterEach(() => rm(root, { recursive: true, force: true }));

describe('NoesisDir', () => {
  it('creates .noesis/, sessions/, logs/, tmp/, cache/, local/ and a .gitignore covering them on first run', async () => {
    const noesis = new NoesisDir(root);

    await noesis.ensureInitialized();

    expect(noesis.path).toBe(join(root, '.noesis'));
    expect(noesis.logDir).toBe(join(root, '.noesis', 'logs'));
    expect((await stat(noesis.resolve('sessions'))).isDirectory()).toBe(true);
    expect((await stat(noesis.logDir)).isDirectory()).toBe(true);
    expect((await stat(noesis.resolve('tmp'))).isDirectory()).toBe(true);
    expect((await stat(noesis.resolve('cache'))).isDirectory()).toBe(true);
    expect(await readFile(join(root, '.noesis', '.gitignore'), 'utf8')).toBe(
      'sessions/\nlogs/\ntmp/\ncache/\nlocal/\n',
    );
  });

  it('leaves a complete .gitignore alone', async () => {
    const noesis = new NoesisDir(root);
    await noesis.ensureInitialized();
    await writeFile(
      noesis.resolve('.gitignore'),
      'sessions/\nlogs/\ntmp/\ncache/\nlocal/\nscratch/\n',
    );

    await noesis.ensureInitialized();

    expect(await readFile(noesis.resolve('.gitignore'), 'utf8')).toBe(
      'sessions/\nlogs/\ntmp/\ncache/\nlocal/\nscratch/\n',
    );
  });

  it('adds the lines an older .gitignore lacks, keeping the rest', async () => {
    const noesis = new NoesisDir(root);
    await noesis.ensureInitialized();
    await writeFile(noesis.resolve('.gitignore'), 'sessions/\nscratch/');

    await noesis.ensureInitialized();

    expect(await readFile(noesis.resolve('.gitignore'), 'utf8')).toBe(
      'sessions/\nscratch/\nlogs/\ntmp/\ncache/\nlocal/\n',
    );
  });

  it('resolves paths under .noesis/', () => {
    const noesis = new NoesisDir(root);
    expect(noesis.resolve('changes', 'x', 'design-docs')).toBe(
      join(root, '.noesis', 'changes', 'x', 'design-docs'),
    );
  });
});
