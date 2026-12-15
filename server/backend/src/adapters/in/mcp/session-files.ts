import { realpath, stat } from 'node:fs/promises';
import { isAbsolute, join, normalize, relative, resolve, sep } from 'node:path';
import { err, ok, type Result } from 'neverthrow';
import { z, type ZodType } from 'zod';
import { readJsonFile, writeJsonFile } from '#backend/platform/files/json-file';
import { MAX_WORKING_FILE_BYTES } from '#backend/platform/files/working-file-limit';

declare const workingFilePathBrand: unique symbol;
export type WorkingFilePath = string & {
  readonly [workingFilePathBrand]: true;
};

export const WorkingFileName = z
  .string()
  .regex(/^[A-Za-z0-9][\w.-]*\.json$/)
  .brand<'WorkingFileName'>()
  .describe(
    'A file name in this session\'s scratch directory, ending in .json, e.g. "design-doc.json"; never a path.',
  );
export type WorkingFileName = z.infer<typeof WorkingFileName>;

export interface SessionFilesLocation {
  repositoryRoot: string;
  sessionsRoot: string;
  realSessionsRoot: string;
  dir: string;
}

export class SessionFiles {
  readonly dir: string;
  readonly sessionsRoot: string;
  private readonly repositoryRoot: string;
  private readonly realSessionsRoot: string;

  constructor(location: SessionFilesLocation) {
    this.dir = location.dir;
    this.sessionsRoot = location.sessionsRoot;
    this.repositoryRoot = location.repositoryRoot;
    this.realSessionsRoot = location.realSessionsRoot;
  }

  async read<T>(schema: ZodType<T>, path: string): Promise<Result<T, string>> {
    const resolved = await this.resolve(path);
    if (resolved.isErr()) {
      return err(
        `${resolved.error} Write the file under ${this.dir} and pass that path.`,
      );
    }
    const { size } = await stat(resolved.value);
    if (size > MAX_WORKING_FILE_BYTES) {
      return err(
        `${resolved.value} is ${size} bytes; a working file is at most ${MAX_WORKING_FILE_BYTES}. Pass the path of the document you wrote, or split it into documents of their own.`,
      );
    }
    return readJsonFile(resolved.value, schema);
  }

  write<T>(name: WorkingFileName, schema: ZodType<T>, value: T): string {
    const path = join(this.dir, name);
    writeJsonFile(path, schema, value);
    return path;
  }

  async resolve(input: string): Promise<Result<WorkingFilePath, string>> {
    const absolute = this.toAbsolute(input);
    const target = await realpathIfExists(absolute);
    if (target === null) return noFileAt(absolute);
    if (!isInside(this.realSessionsRoot, target)) {
      return this.notUnderSessions(input);
    }
    return ok(target as WorkingFilePath);
  }

  private toAbsolute(input: string): string {
    return isAbsolute(input)
      ? normalize(input)
      : resolve(this.repositoryRoot, input);
  }

  private notUnderSessions(input: string): Result<never, string> {
    return err(
      `${input} is not under ${relative(this.repositoryRoot, this.sessionsRoot)}/. Tools accept only paths under .noesis/sessions/; this session's directory is ${this.dir}.`,
    );
  }
}

function isInside(parent: string, child: string): boolean {
  const rel = relative(parent, child);
  if (rel === '' || isAbsolute(rel)) return false;
  return rel !== '..' && !rel.startsWith(`..${sep}`);
}

async function realpathIfExists(path: string): Promise<string | null> {
  try {
    return await realpath(path);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null;
    throw error;
  }
}

function noFileAt(path: string): Result<never, string> {
  return err(`No file at ${path}.`);
}
