import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { v7 as uuidv7 } from 'uuid';
import type { AgentFiles } from '#backend/app/agent/agent-files';

const UPLOADS_DIR_NAME = 'uploads';

export class SessionAgentFiles implements AgentFiles {
  private readonly dir: string;

  constructor(sessionDir: string) {
    this.dir = join(sessionDir, UPLOADS_DIR_NAME);
  }

  async save(name: string, bytes: Uint8Array): Promise<string> {
    const dir = join(this.dir, uuidv7());
    await mkdir(dir, { recursive: true });
    const path = join(dir, name);
    await writeFile(path, bytes);
    return path;
  }
}
