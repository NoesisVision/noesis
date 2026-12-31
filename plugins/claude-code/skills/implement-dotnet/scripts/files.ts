import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { mkdir, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { SourceFile } from './csharp.ts';

const SKIPPED = new Set(['bin', 'obj', 'node_modules', '.git', '.noesis']);

export class Files {
  readonly byHand: string[] = [];
  private readonly texts = new Map<string, string>();
  private readonly deleted = new Set<string>();

  get created(): string[] {
    return [...this.texts.keys()].filter((path) => !existsSync(path)).sort();
  }

  get changed(): string[] {
    return [...this.texts.keys()]
      .filter(
        (path) =>
          existsSync(path) &&
          this.texts.get(path) !== readFileSync(path, 'utf8'),
      )
      .sort();
  }

  get removed(): string[] {
    return [...this.deleted].sort();
  }

  exists(path: string): boolean {
    return (
      !this.deleted.has(path) && (this.texts.has(path) || existsSync(path))
    );
  }

  read(path: string): string {
    return this.texts.get(path) ?? readFileSync(path, 'utf8');
  }

  write(path: string, text: string): void {
    this.texts.set(path, text);
  }

  edit(path: string, change: (file: SourceFile) => void): void {
    const file = new SourceFile(this.read(path));
    change(file);
    this.write(path, file.text);
  }

  delete(path: string): void {
    this.texts.delete(path);
    if (existsSync(path)) this.deleted.add(path);
  }

  find(dir: string, matches: (path: string) => boolean): string[] {
    const onDisk = existsSync(dir) ? walk(dir) : [];
    const written = [...this.texts.keys()].filter(
      (path) => dir === '.' || path.startsWith(`${dir}/`),
    );
    return [...new Set([...onDisk, ...written])]
      .filter((path) => matches(path) && !this.deleted.has(path))
      .sort();
  }

  async save(): Promise<void> {
    for (const [path, text] of this.texts) {
      await mkdir(dirname(path), { recursive: true });
      await writeFile(path, text);
    }
    for (const path of this.deleted) await rm(path);
  }
}

function walk(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    if (SKIPPED.has(entry.name)) return [];
    const path = join(dir, entry.name);
    return entry.isDirectory() ? walk(path) : [path];
  });
}
