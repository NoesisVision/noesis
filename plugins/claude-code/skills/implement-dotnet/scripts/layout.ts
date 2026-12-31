import { existsSync, readFileSync } from 'node:fs';
import { basename, dirname, join, relative } from 'node:path';
import { SourceFile } from './csharp.ts';
import { type Design, kindOf, pathOf } from './design.ts';
import type { Files } from './files.ts';

export interface Place {
  dir: string;
  namespace: string;
}

export class Layout {
  private readonly places = new Map<string, Place>();
  private readonly sources = new Map<string, string>();

  constructor(
    private readonly design: Design,
    private readonly files: Files,
  ) {
    for (const { id, source } of design.elements.values()) {
      if (
        kindOf(id) !== 'building_block' ||
        !source?.path ||
        !existsSync(source.path)
      )
        continue;
      this.sources.set(id, this.mainFileOf(id, source.path));
      const module = pathOf(id).split('.').slice(0, -1).join('.');
      if (this.places.has(module)) continue;
      const { namespace } = new SourceFile(readFileSync(source.path, 'utf8'));
      this.places.set(module, { dir: dirname(source.path), namespace });
    }
  }

  get roots(): string[] {
    return [
      ...new Set(
        [...this.places.keys()].map((module) => module.split('.')[0]!),
      ),
    ];
  }

  isKnown(root: string): boolean {
    return this.places.has(root) || this.roots.includes(root);
  }

  know(root: string, place: Place): void {
    this.places.set(root, place);
  }

  placeOf(module: string): Place {
    const known = this.places.get(module);
    if (known) return known;
    const parts = module.split('.');
    const child = parts.pop()!;
    if (parts.length === 0) return this.rootFromChild(child);
    const parent = this.placeOf(parts.join('.'));
    return {
      dir: join(parent.dir, child),
      namespace: `${parent.namespace}.${child}`,
    };
  }

  fileOf(block: string): string {
    const known = this.sources.get(block);
    if (known) return known;
    const path = pathOf(block);
    const name = path.slice(path.lastIndexOf('.') + 1);
    return join(
      this.placeOf(path.slice(0, path.length - name.length - 1)).dir,
      `${name.replaceAll(' ', '.')}.cs`,
    );
  }

  databaseOf(block: string): string | undefined {
    const { dir } = this.placeOf(pathOf(block).split('.')[0]!);
    return this.files
      .find(dir, (path) => path.endsWith('.cs'))
      .map((path) => /\[ConnectsTo\("(\w+)"/.exec(this.files.read(path))?.[1])
      .find((database) => database !== undefined && database !== 'TODO');
  }

  projectOf(module: string): string {
    const project = this.projectAbove(this.placeOf(module).dir);
    if (!project) throw new Error(`No project holds the module ${module}.`);
    return project;
  }

  specsProjectOf(module: string): string {
    const project = this.projectOf(module);
    const name = basename(project, '.csproj');
    const tests = this.files.find('.', (path) =>
      /(?:Specs?|Tests?)\.csproj$/.test(path),
    );
    const specs =
      tests.find((path) => basename(path) === `${name}.Specs.csproj`) ??
      tests.find((path) => basename(path).startsWith(`${name}.`)) ??
      tests.find((path) => this.files.read(path).includes(`${name}.csproj`));
    if (!specs) throw new Error(`No specs project tests ${project}.`);
    return specs;
  }

  specsOf(module: string): Place {
    const project = this.projectOf(module);
    const specs = this.specsProjectOf(module);
    const root = this.placeOf(module.split('.')[0]!);
    const place = this.placeOf(module);
    const [, declared] =
      /<RootNamespace>([^<]+)</.exec(this.files.read(specs)) ?? [];
    const namespace =
      declared ?? this.namespaceAt(dirname(specs)) ?? `${root.namespace}.Specs`;
    return {
      dir: join(dirname(specs), relative(dirname(project), place.dir)),
      namespace: `${namespace}${place.namespace.slice(root.namespace.length)}`,
    };
  }

  private namespaceAt(dir: string): string | undefined {
    for (const path of this.files.find(dir, (each) => each.endsWith('.cs'))) {
      const { namespace } = new SourceFile(this.files.read(path));
      const inner = relative(dir, dirname(path)).replaceAll('/', '.');
      if (inner === '' && namespace) return namespace;
      if (inner !== '' && namespace.endsWith(`.${inner}`))
        return namespace.slice(0, -inner.length - 1);
    }
    return undefined;
  }

  specsRootOf({ dir }: Place): string {
    return dirname(this.projectAbove(dir) ?? join(dir, 'x'));
  }

  private projectAbove(start: string): string | undefined {
    for (let dir = start; ; dir = dirname(dir)) {
      const [project] = this.files.find(
        dir,
        (path) => dirname(path) === dir && path.endsWith('.csproj'),
      );
      if (project || dir === '.' || dir === '/') return project;
    }
  }

  private mainFileOf(id: string, path: string): string {
    const name = pathOf(id).split('.').at(-1)!;
    const main = join(dirname(path), `${name}.cs`);
    return !name.includes(' ') && existsSync(main) ? main : path;
  }

  private rootFromChild(root: string): Place {
    for (const [module, place] of this.places) {
      if (!module.startsWith(`${root}.`)) continue;
      const depth = module.split('.').length - 1;
      return {
        dir: join(place.dir, ...Array<string>(depth).fill('..')),
        namespace: place.namespace.split('.').slice(0, -depth).join('.'),
      };
    }
    throw new Error(`Nothing says where the module ${root} is.`);
  }
}
