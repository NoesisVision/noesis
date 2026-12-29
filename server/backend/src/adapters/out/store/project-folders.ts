import type { Dirent, Stats } from 'node:fs';
import { readdir, stat } from 'node:fs/promises';
import { basename, dirname, join, resolve } from 'node:path';
import type {
  FolderEntry,
  FolderKind,
  FolderListing,
  ProjectFolder,
  ProjectFolders,
} from '#backend/app/projects/projects';
import type { ScannerStack } from '#backend/app/scanners/scanner-setup';
import { NoesisDir } from '#backend/platform/files/noesis-dir';
import { scanningStateOf } from './scanner-settings.repository';

const LISTED = 200;

const JAVA_BUILD_FILES = new Set([
  'pom.xml',
  'build.gradle',
  'build.gradle.kts',
  'settings.gradle',
  'settings.gradle.kts',
]);
const DOTNET_BUILD_FILE = /\.(sln|slnx|csproj)$/;

export class FileProjectFolders implements ProjectFolders {
  private readonly home: string;

  constructor(home: string) {
    this.home = home;
  }

  async inspect(typed: string): Promise<ProjectFolder | null> {
    const path = resolve(typed);
    const entries = await entriesOrNull(path);
    if (entries === null) return null;
    const names = entries.map((entry) => entry.name);
    const noesis = new NoesisDir(path);
    const hasNoesis = names.includes('.noesis');
    return {
      root: path,
      name: basename(path),
      gitCheckout: names.includes('.git'),
      hasNoesis,
      scanning: hasNoesis ? await scanningStateOf(noesis) : 'missing',
      stack: stackOf(names),
    };
  }

  async list(path: string | null): Promise<FolderListing | null> {
    const folder = path ?? this.home;
    const entries = await entriesOrNull(folder);
    if (entries === null) return null;
    const shown = entries
      .filter((entry) => entry.isDirectory() && !entry.name.startsWith('.'))
      .map((entry) => entry.name)
      .toSorted((a, b) => a.localeCompare(b));
    const folders = await Promise.all(
      shown.slice(0, LISTED).map((name) => this.entryOf(folder, name)),
    );
    return {
      path: folder,
      parent: folder === '/' ? null : dirname(folder),
      folders,
      more: shown.length > LISTED,
    };
  }

  private async entryOf(folder: string, name: string): Promise<FolderEntry> {
    const path = join(folder, name);
    return { name, path, kind: await kindOf(path) };
  }
}

async function kindOf(path: string): Promise<FolderKind> {
  if (await exists(join(path, '.noesis'))) return 'noesis';
  if (await exists(join(path, '.git'))) return 'git';
  return 'plain';
}

function stackOf(names: readonly string[]): ScannerStack | null {
  if (names.some((name) => JAVA_BUILD_FILES.has(name))) return 'java';
  if (names.some((name) => DOTNET_BUILD_FILE.test(name))) return 'dotnet';
  return null;
}

async function entriesOrNull(path: string): Promise<Dirent[] | null> {
  try {
    return await readdir(path, { withFileTypes: true });
  } catch (error) {
    if (isMissing(error)) return null;
    throw error;
  }
}

async function exists(path: string): Promise<boolean> {
  return (await statOrNull(path)) !== null;
}

async function statOrNull(path: string): Promise<Stats | null> {
  try {
    return await stat(path);
  } catch (error) {
    if (isMissing(error)) return null;
    throw error;
  }
}

function isMissing(error: unknown): boolean {
  const code = (error as NodeJS.ErrnoException).code;
  return code === 'ENOENT' || code === 'ENOTDIR' || code === 'EACCES';
}
