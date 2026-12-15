import { mkdir, readFile, stat, writeFile } from 'node:fs/promises';
import { basename, dirname, extname } from 'node:path';
import { parseArgs } from 'node:util';

export const MAX_WORKING_FILE_BYTES = 4 * 1024 * 1024;

export interface WorkingFile {
  title: string;
  date: string;
  content: string;
}

export interface WorkingFileOptions {
  title?: string;
  date?: string;
}

export function titleOf(content: string, sourcePath: string): string {
  const heading = /^#[ \t]+(.+?)[ \t]*#*[ \t]*$/m.exec(content);
  return heading?.[1]?.trim() || basename(sourcePath, extname(sourcePath));
}

export function isoDate(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

export async function buildWorkingFile(
  sourcePath: string,
  options: WorkingFileOptions = {},
): Promise<WorkingFile> {
  const content = await readFile(sourcePath, 'utf8');
  const title = options.title?.trim() || titleOf(content, sourcePath);
  return {
    title,
    date: options.date ?? isoDate((await stat(sourcePath)).mtime),
    content,
  };
}

async function main(): Promise<void> {
  const { values, positionals } = parseArgs({
    args: process.argv.slice(2),
    options: {
      title: { type: 'string' },
      date: { type: 'string' },
    },
    allowPositionals: true,
  });
  const [sourcePath, workingPath] = positionals;
  if (!sourcePath || !workingPath || positionals.length > 2) {
    throw new Error(
      'Usage: write-working-file.ts <source.md> <working-file.json> [--title <title>] [--date <YYYY-MM-DD>]',
    );
  }

  const workingFile = await buildWorkingFile(sourcePath, values);
  const json = `${JSON.stringify(workingFile, null, 2)}\n`;
  const bytes = Buffer.byteLength(json);
  if (bytes > MAX_WORKING_FILE_BYTES) {
    throw new Error(
      `The working file would be ${bytes} bytes; the service accepts at most ${MAX_WORKING_FILE_BYTES}. Split the source into documents of their own.`,
    );
  }

  await mkdir(dirname(workingPath), { recursive: true });
  await writeFile(workingPath, json);
  console.log(
    JSON.stringify({
      path: workingPath,
      title: workingFile.title,
      date: workingFile.date,
      contentCharacters: workingFile.content.length,
    }),
  );
}

if (import.meta.main) {
  try {
    await main();
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exit(1);
  }
}
