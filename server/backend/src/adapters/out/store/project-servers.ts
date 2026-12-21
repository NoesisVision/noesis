import { mkdir, readdir, rm } from 'node:fs/promises';
import {
  RunningServer,
  type ProjectServers,
} from '#backend/app/projects/projects';
import { readJsonFile, writeJsonFile } from '#backend/platform/files/json-file';
import type { MachineDir } from '#backend/platform/files/machine-dir';

const START_WAIT_MS = 10_000;
const POLL_MS = 100;

export interface ServerEntry {
  executable: string;
  script: string;
}

export class FileProjectServers implements ProjectServers {
  private readonly dir: string;
  private readonly entry: ServerEntry;

  constructor(machine: MachineDir, entry: ServerEntry) {
    this.dir = machine.resolve('servers');
    this.entry = entry;
  }

  async running(): Promise<RunningServer[]> {
    const names = await this.fileNames();
    const read = await Promise.all(names.map((name) => this.read(name)));
    return read.filter((server): server is RunningServer => server !== null);
  }

  async start(root: string): Promise<RunningServer | null> {
    const child = Bun.spawn([this.entry.executable, this.entry.script], {
      env: {
        ...process.env,
        NOESIS_ROOT: root,
        NOESIS_MODE: 'ui',
        NOESIS_OPEN_BROWSER: '0',
        PORT: '0',
      },
      stdio: ['ignore', 'ignore', 'ignore'],
      detached: true,
    });
    child.unref();
    return this.waitFor(child.pid);
  }

  register(server: RunningServer): void {
    writeJsonFile(this.pathOf(server.pid), RunningServer, server);
  }

  async unregister(pid: number): Promise<void> {
    await rm(this.pathOf(pid), { force: true });
  }

  private async waitFor(pid: number): Promise<RunningServer | null> {
    const until = Date.now() + START_WAIT_MS;
    while (Date.now() < until) {
      const started = await this.read(`${pid}.json`);
      if (started !== null) return started;
      if (!isAlive(pid)) return null;
      await Bun.sleep(POLL_MS);
    }
    return null;
  }

  private async read(name: string): Promise<RunningServer | null> {
    const path = `${this.dir}/${name}`;
    if (!(await Bun.file(path).exists())) return null;
    const read = await readJsonFile(path, RunningServer);
    if (read.isErr() || !isAlive(read.value.pid)) {
      await rm(path, { force: true });
      return null;
    }
    return read.value;
  }

  private async fileNames(): Promise<string[]> {
    await mkdir(this.dir, { recursive: true });
    return (await readdir(this.dir)).filter((name) => name.endsWith('.json'));
  }

  private pathOf(pid: number): string {
    return `${this.dir}/${pid}.json`;
  }
}

function isAlive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    const { code } = error as NodeJS.ErrnoException;
    if (code === 'ESRCH' || code === 'EPERM') return false;
    throw error;
  }
}
