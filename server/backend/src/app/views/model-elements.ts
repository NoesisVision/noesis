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
  | 'deployment_container'
  | 'rule'
  | 'scenario';

export type DesignMark = 'added' | 'modified' | 'removed';

const NOT_DRAWN: ReadonlySet<ElementWord> = new Set<ElementWord>([
  'rule',
  'scenario',
]);

const GOVERNS: ReadonlySet<Relation['kind']> = new Set<Relation['kind']>([
  'behavior_governs_rule',
  'process_governs_rule',
]);

const ILLUSTRATES: ReadonlySet<Relation['kind']> = new Set<Relation['kind']>([
  'scenario_illustrates_rule',
  'scenario_illustrates_manual_process',
]);

export interface ModelElement {
  id: string;
  name: string;
  kind: ElementWord;
  definition: string | null;
  design: DesignMark | null;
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
  private readonly governorsOf = new Map<string, string[]>();
  private readonly illustratedBy = new Map<string, string[]>();

  constructor(
    model: SystemModel,
    design: Readonly<Record<string, DesignMark>> = {},
  ) {
    this.byId = new Map(
      elementsOf(model).map((each) => [
        each.id,
        { ...each, design: design[each.id] ?? null },
      ]),
    );
    for (const { kind, from, to } of model.relations) {
      if (GOVERNS.has(kind))
        this.governorsOf.set(to, [...(this.governorsOf.get(to) ?? []), from]);
      if (ILLUSTRATES.has(kind))
        this.illustratedBy.set(from, [
          ...(this.illustratedBy.get(from) ?? []),
          to,
        ]);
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
    changed: DesignMark | 'any' | null = null,
  ): ModelElement[] {
    const wanted = wordsOf(words);
    const inside = within === null ? null : new Set(this.contentOf(within));
    return [...this.byId.values()].filter(
      ({ id, name, kind, definition, design }) => {
        if (kinds.length > 0 && !kinds.includes(kind)) return false;
        if (
          inside !== null &&
          !this.drawnFor(id).some((drawn) => inside.has(drawn))
        )
          return false;
        if (
          changed === 'any'
            ? design === null
            : changed !== null && design !== changed
        )
          return false;
        const text = wordsOf(`${id} ${name} ${definition ?? ''}`).join(' ');
        return wanted.every((word) => text.includes(word));
      },
    );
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

  mostConnected(
    kinds: readonly ElementWord[],
    within: string | null,
  ): { element: ModelElement; relations: number }[] {
    return this.search('', kinds, within)
      .map((element) => ({
        element,
        relations: this.relatedTo(element.id).length,
      }))
      .filter(({ relations }) => relations > 0)
      .toSorted((a, b) => b.relations - a.relations);
  }

  isDrawn(id: string): boolean {
    const found = this.byId.get(id);
    return found !== undefined && !NOT_DRAWN.has(found.kind);
  }

  drawnFor(id: string): string[] {
    const found = this.byId.get(id);
    if (found === undefined || !NOT_DRAWN.has(found.kind)) return [id];
    if (found.kind === 'rule') return this.governorsOf.get(id) ?? [];
    return (this.illustratedBy.get(id) ?? []).flatMap((each) =>
      this.drawnFor(each),
    );
  }

  withSurroundings(ids: readonly string[]): string[] {
    return [
      ...new Set(
        ids
          .flatMap((id) => this.drawnFor(id))
          .flatMap((id) => [...this.containersOf(id), ...this.contentOf(id)]),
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

function elementsOf(model: SystemModel): Omit<ModelElement, 'design'>[] {
  const ofKind = (
    kind: ElementWord,
    found: readonly Omit<ModelElement, 'kind' | 'design'>[],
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
    ...model.rules.map(({ id, name, description }) => ({
      id,
      name,
      definition: description,
      kind: 'rule' as const,
    })),
    ...model.scenarios.map(({ id, name, description }) => ({
      id,
      name,
      definition: description,
      kind: 'scenario' as const,
    })),
  ];
}

const wordsOf = (text: string): string[] =>
  text
    .replace(/(\p{Ll})(\p{Lu})/gu, '$1 $2')
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter((word) => word !== '');
