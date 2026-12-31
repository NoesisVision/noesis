import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { readJson, runScript } from './design.ts';

export interface Assets {
  packageFolders?: Record<string, unknown>;
  libraries?: Record<string, { type: string; path: string; files?: string[] }>;
}

const TOOLKIT = /^NoesisVision\./i;
const DOCS = /^README\.md$|^lib\/.*\.xml$/i;
const SKIPPED = new Set(['bin', 'node_modules', '.git', '.noesis']);

export function docsIn(
  { packageFolders = {}, libraries = {} }: Assets,
  exists: (path: string) => boolean = existsSync,
): string[] {
  return Object.entries(libraries)
    .filter(([name, { type }]) => type === 'package' && TOOLKIT.test(name))
    .flatMap(([name, { path, files = [] }]) => {
      const docs = files
        .filter((file) => DOCS.test(file))
        .flatMap(
          (file) =>
            Object.keys(packageFolders)
              .map((folder) => join(folder, path, file))
              .find(exists) ?? [],
        );
      return [
        name.replace('/', ' '),
        ...(docs.length > 0 ? docs : ['no docs']).map((doc) => `  ${doc}`),
      ].join('\n');
    });
}

function restore(): void {
  const { status, stdout, stderr, error } = spawnSync('dotnet', ['restore'], {
    encoding: 'utf8',
  });
  if (error) throw error;
  if (status !== 0) throw new Error(`${stdout}${stderr}`.trim());
}

const assetFiles = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory())
      return SKIPPED.has(entry.name) ? [] : assetFiles(path);
    return entry.name === 'project.assets.json' ? [path] : [];
  });

if (import.meta.main)
  await runScript('toolkits.ts, in the folder of the solution', async () => {
    restore();
    const assets = await Promise.all(assetFiles('.').map(readJson));
    const docs = new Set(assets.flatMap((each) => docsIn(each as Assets)));
    if (docs.size === 0)
      throw new Error('No project here uses a NoesisVision package.');
    console.log([...docs].sort().join('\n'));
    return 0;
  });
