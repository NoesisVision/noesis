import { randomBytes } from 'node:crypto';
import {
  linkSync,
  mkdirSync,
  renameSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { readFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { err, ok, type Result } from 'neverthrow';
import { z, type ZodType } from 'zod';

const ISSUE_CAP = 20;

export function parseJson<T>(
  text: string,
  schema: ZodType<T>,
): Result<T, string> {
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch (error) {
    return err(`Unreadable JSON: ${String(error)}`);
  }
  const parsed = schema.safeParse(json);
  return parsed.success ? ok(parsed.data) : err(describeIssues(parsed.error));
}

export async function readJsonFile<T>(
  path: string,
  schema: ZodType<T>,
): Promise<Result<T, string>> {
  let text: string;
  try {
    text = await readFile(path, 'utf8');
  } catch (error) {
    return err(`Unreadable JSON: ${String(error)}`);
  }
  return parseJson(text, schema);
}

export function writeJsonFile<T>(
  path: string,
  schema: ZodType<T>,
  value: T,
): void {
  const content = encodeJson(path, schema, value);
  mkdirSync(dirname(path), { recursive: true });
  const temp = tempBeside(path);
  try {
    writeFileSync(temp, content);
    renameSync(temp, path);
  } catch (error) {
    rmSync(temp, { force: true });
    throw error;
  }
}

export function createJsonFile<T>(
  path: string,
  schema: ZodType<T>,
  value: T,
): boolean {
  const content = encodeJson(path, schema, value);
  mkdirSync(dirname(path), { recursive: true });
  const temp = tempBeside(path);
  try {
    writeFileSync(temp, content);
    return linkIfFree(temp, path);
  } finally {
    rmSync(temp, { force: true });
  }
}

export class JsonFileError extends Error {
  readonly path: string;

  constructor(path: string, message: string) {
    super(`${path}: ${message}`);
    this.name = 'JsonFileError';
    this.path = path;
  }
}

function describeIssues(error: z.ZodError): string {
  const shown = new z.ZodError(error.issues.slice(0, ISSUE_CAP));
  const more = error.issues.length - ISSUE_CAP;
  return z.prettifyError(shown) + (more > 0 ? `\n… and ${more} more` : '');
}

function encodeJson<T>(path: string, schema: ZodType<T>, value: T): string {
  const encoded = schema.safeEncode(value);
  if (!encoded.success) {
    throw new JsonFileError(path, describeIssues(encoded.error));
  }
  return `${JSON.stringify(encoded.data, null, 2)}\n`;
}

function tempBeside(path: string): string {
  return `${path}.${randomBytes(6).toString('hex')}.tmp`;
}

function linkIfFree(from: string, to: string): boolean {
  try {
    linkSync(from, to);
    return true;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'EEXIST') return false;
    throw error;
  }
}
