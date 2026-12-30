import { DesignBuffer } from '#backend/app/design-buffer/design-buffer';
import type { DesignBufferRepository } from '#backend/app/design-buffer/design-buffer.repository';
import {
  JsonFileError,
  readJsonFile,
  writeJsonFile,
} from '#backend/platform/files/json-file';
import type { NoesisDir } from '#backend/platform/files/noesis-dir';

export class DesignBufferFileRepository implements DesignBufferRepository {
  private readonly path: string;

  constructor(noesis: NoesisDir) {
    this.path = noesis.resolve('graph', 'design-buffer.json');
  }

  async get(): Promise<DesignBuffer> {
    if (!(await Bun.file(this.path).exists())) return DesignBuffer.empty();
    const buffer = await readJsonFile(this.path, DesignBuffer);
    if (buffer.isErr()) throw new JsonFileError(this.path, buffer.error);
    return buffer.value;
  }

  async save(buffer: DesignBuffer): Promise<void> {
    writeJsonFile(this.path, DesignBuffer, buffer);
  }
}
