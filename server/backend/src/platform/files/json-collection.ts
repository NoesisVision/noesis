import { existsSync, rmSync } from 'node:fs';
import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { ZodType } from 'zod';
import {
  createJsonFile,
  JsonFileError,
  parseJson,
  writeJsonFile,
} from './json-file';

export interface FileLayout<T extends { id: string }> {
  nameOf(entity: T): string;
  nameOfId(id: T['id']): string | null;
  holds(name: string): boolean;
  misnaming(name: string): string | null;
}

const FILE_NAME_PATTERN = /^[a-z0-9][a-z0-9-]*$/;

export function byId<T extends { id: string }>(kind: string): FileLayout<T> {
  const suffix = `.${kind}.json`;
  const nameOfId = (id: string): string => {
    if (!FILE_NAME_PATTERN.test(id)) {
      throw new Error(
        `Invalid id ${JSON.stringify(id)}; ids match ${FILE_NAME_PATTERN}.`,
      );
    }
    return `${id}${suffix}`;
  };
  return {
    nameOf: (entity) => nameOfId(entity.id),
    nameOfId,
    holds: (name) => name.endsWith(suffix),
    misnaming: (name) =>
      FILE_NAME_PATTERN.test(name.slice(0, -suffix.length))
        ? null
        : `the file name is not an id; ids match ${FILE_NAME_PATTERN}.`,
  };
}

export function nameFromContent<T extends { id: string }>(
  pattern: RegExp,
  nameOf: (entity: T) => string,
): FileLayout<T> {
  return {
    nameOf,
    nameOfId: () => null,
    holds: (name) => pattern.test(name),
    misnaming: () => null,
  };
}

export class JsonCollection<T extends { id: string }> {
  private readonly schema: ZodType<T>;
  private readonly dir: string;
  private readonly layout: FileLayout<T>;

  constructor(schema: ZodType<T>, dir: string, layout: FileLayout<T>) {
    this.schema = schema;
    this.dir = dir;
    this.layout = layout;
  }

  async get(id: T['id']): Promise<T | null> {
    const name = this.layout.nameOfId(id);
    if (name !== null) return this.read(name);
    for (const latest of (await this.names()).reverse()) {
      const entity = await this.read(latest);
      if (entity?.id === id) return entity;
    }
    return null;
  }

  async list(): Promise<T[]> {
    return this.readAll(await this.names());
  }

  async names(): Promise<string[]> {
    const names = (await readdirIfExists(this.dir)).filter((name) =>
      this.layout.holds(name),
    );
    for (const name of names) this.assertWellNamed(name);
    return names.sort(byCodeUnit);
  }

  async readAll(names: string[]): Promise<T[]> {
    const entities = await Promise.all(names.map((name) => this.read(name)));
    return entities
      .filter((entity) => entity !== null)
      .sort((a, b) => byCodeUnit(a.id, b.id));
  }

  async create(entity: T): Promise<boolean> {
    return createJsonFile(this.pathOf(entity), this.schema, entity);
  }

  async replace(entity: T): Promise<boolean> {
    const path = this.pathOf(entity);
    if (!existsSync(path)) return false;
    writeJsonFile(path, this.schema, entity);
    return true;
  }

  async save(entity: T): Promise<void> {
    writeJsonFile(this.pathOf(entity), this.schema, entity);
  }

  async delete(id: T['id']): Promise<boolean> {
    const path = this.pathOfId(id);
    if (!existsSync(path)) return false;
    rmSync(path, { force: true });
    return true;
  }

  private pathOf(entity: T): string {
    return join(this.dir, this.layout.nameOf(entity));
  }

  private pathOfId(id: T['id']): string {
    const name = this.layout.nameOfId(id);
    if (name === null) {
      throw new Error(`${this.dir} names its files by content, not by id.`);
    }
    return join(this.dir, name);
  }

  private assertWellNamed(name: string): void {
    const problem = this.layout.misnaming(name);
    if (problem !== null)
      throw new JsonFileError(join(this.dir, name), problem);
  }

  private async read(name: string): Promise<T | null> {
    const path = join(this.dir, name);
    const text = await readFileIfExists(path);
    if (text === null) return null;
    const result = parseJson(text, this.schema);
    if (result.isErr()) throw new JsonFileError(path, result.error);
    this.assertNamedBy(result.value, path, name);
    return result.value;
  }

  private assertNamedBy(entity: T, path: string, name: string): void {
    const expected = this.layout.nameOf(entity);
    if (expected !== name) {
      throw new JsonFileError(
        path,
        `its content does not match its file name; it belongs in ${expected}.`,
      );
    }
  }
}

function byCodeUnit(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

async function readdirIfExists(dir: string): Promise<string[]> {
  try {
    return await readdir(dir);
  } catch (error) {
    if (isMissing(error)) return [];
    throw error;
  }
}

async function readFileIfExists(path: string): Promise<string | null> {
  try {
    return await readFile(path, 'utf8');
  } catch (error) {
    if (isMissing(error)) return null;
    throw error;
  }
}

function isMissing(error: unknown): boolean {
  return (error as NodeJS.ErrnoException).code === 'ENOENT';
}
