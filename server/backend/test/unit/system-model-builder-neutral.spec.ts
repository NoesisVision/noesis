import { describe, expect, it } from 'bun:test';
import { readdir, readFile } from 'node:fs/promises';
import { join, relative } from 'node:path';

/*
 * The neutrality guard of docs/plans/system-model-builder-redesign.md: the
 * shared code, the queries and the builders know no language. Everything that
 * does lives under `languages/`.
 */

const BUILDERS = join(
  import.meta.dir,
  '../../src/app/scanners/system-model-builder',
);

/** What only a language file may say: a language or family name, a node id literal, a language bag key. */
const LANGUAGE_MARKS = [
  /\b(csharp|java|dotnet|jvm|kotlin|typescript|roslyn|lombok)\b/i,
  /['"`][ATMPF]:[A-Za-z]/,
  /languageSpecific/,
];

async function sourcesOutsideLanguages(dir: string): Promise<string[]> {
  const entries = await readdir(dir, { withFileTypes: true });
  const files: string[] = [];
  for (const entry of entries) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name !== 'languages') {
        files.push(...(await sourcesOutsideLanguages(path)));
      }
    } else if (entry.name.endsWith('.ts')) {
      files.push(path);
    }
  }
  return files;
}

function withoutComments(source: string): string {
  return source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
}

describe('the system model builder outside languages/', () => {
  it('names no language, no node id and no language bag key', async () => {
    const files = await sourcesOutsideLanguages(BUILDERS);
    expect<unknown>(files.length).toBeGreaterThan(10);
    const offenders: string[] = [];
    for (const file of files) {
      const code = withoutComments(await readFile(file, 'utf8'));
      for (const mark of LANGUAGE_MARKS) {
        const found = mark.exec(code);
        if (found !== null) {
          offenders.push(`${relative(BUILDERS, file)}: ${found[0]}`);
        }
      }
    }
    expect<unknown>(offenders).toEqual([]);
  });
});
