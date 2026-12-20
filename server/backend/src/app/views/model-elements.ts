import {
  type Dependency,
  dependenciesOf,
} from '#backend/app/system-model/dependencies';
import type {
  BuildingBlockKind,
  Relation,
  SystemModel,
} from '#backend/app/system-model/system-model';

export type ElementWord =
  | BuildingBlockKind
  | 'module'
  | 'behavior'
  | 'actor'
  | 'manual_process'
  | 'library'
  | 'deployment_container';

export interface ModelElement {
  id: string;
  name: string;
  kind: ElementWord;
  definition: string | null;
}

const CONTAINS: ReadonlySet<Relation['kind']> = new Set<Relation['kind']>([
  'module_contains_module',
  'module_contains_block',
  'exposes',
]);

export class ModelElements {
  private readonly byId: ReadonlyMap<string, ModelElement>;
  private readonly insideOf = new Map<string, string[]>();
  private readonly containerOf = new Map<string, string>();
  private readonly relations: readonly (Relation | Dependency)[];

  constructor(model: SystemModel) {
    this.byId = new Map(elementsOf(model).map((each) => [each.id, each]));
    for (const { kind, from, to } of model.relations) {
      if (!CONTAINS.has(kind)) continue;
      this.containerOf.set(to, from);
      this.insideOf.set(from, [...(this.insideOf.get(from) ?? []), to]);
    }
    this.relations = [
      ...model.relations.filter(({ kind }) => !CONTAINS.has(kind)),
      ...dependenciesOf(model),
    ];
  }

  get(id: string): ModelElement | null {
    return this.byId.get(id) ?? null;
  }

  search(
    words: string,
    kinds: readonly ElementWord[],
    within: string | null,
  ): ModelElement[] {
    const wanted = wordsOf(words);
    const inside = within === null ? null : new Set(this.contentOf(within));
    return [...this.byId.values()].filter(({ id, kind, definition }) => {
      if (kinds.length > 0 && !kinds.includes(kind)) return false;
      if (inside !== null && !inside.has(id)) return false;
      const text = wordsOf(`${id} ${definition ?? ''}`).join(' ');
      return wanted.every((word) => text.includes(word));
    });
  }

  relatedTo(id: string): { kind: string; from: string; to: string }[] {
    const inside = new Set(this.contentOf(id));
    return this.relations
      .filter(
        ({ from, to }) =>
          this.byId.has(from) &&
          this.byId.has(to) &&
          inside.has(from) !== inside.has(to),
      )
      .map(({ kind, from, to }) => ({ kind, from, to }));
  }

  contentOf(id: string): string[] {
    return [
      id,
      ...(this.insideOf.get(id) ?? []).flatMap((each) => this.contentOf(each)),
    ];
  }

  withSurroundings(ids: readonly string[]): string[] {
    return [
      ...new Set(
        ids.flatMap((id) => [...this.containersOf(id), ...this.contentOf(id)]),
      ),
    ];
  }

  private containersOf(id: string): string[] {
    const container = this.containerOf.get(id);
    return container === undefined
      ? []
      : [...this.containersOf(container), container];
  }
}

function elementsOf(model: SystemModel): ModelElement[] {
  const ofKind = (
    kind: ElementWord,
    found: readonly Omit<ModelElement, 'kind'>[],
  ) =>
    found.map(({ id, name, definition }) => ({ id, name, definition, kind }));
  return [
    ...ofKind('module', model.modules),
    ...model.buildingBlocks.map(({ id, name, definition, type }) => ({
      id,
      name,
      definition,
      kind: type,
    })),
    ...ofKind('behavior', model.behaviors),
    ...ofKind('actor', model.actors),
    ...ofKind('manual_process', model.manualProcesses),
    ...ofKind('library', model.libraries),
    ...ofKind('deployment_container', model.deploymentContainers),
  ];
}

const wordsOf = (text: string): string[] =>
  text
    .replace(/(\p{Ll})(\p{Lu})/gu, '$1 $2')
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter((word) => word !== '');
