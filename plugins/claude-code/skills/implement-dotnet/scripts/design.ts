import { readFile } from 'node:fs/promises';

export type Change = 'added' | 'modified' | 'removed' | 'unchanged';

export interface Step {
  kind: 'given' | 'when' | 'then';
  text: string;
}

export interface Element {
  id: string;
  name: string;
  change: Change;
  changed: readonly string[];
  type?: string;
  kind?: string;
  definition?: string | null;
  description?: string | null;
  rationale?: string | null;
  diagram?: string | null;
  steps?: Step[];
  source?: { path: string; startLine: number | null; endLine: number | null };
}

export interface Relation {
  kind: string;
  from: string;
  to: string;
  change: Change;
  name?: string;
  cardinality?: string;
  position?: number;
  order?: number;
}

interface Json {
  [key: string]: unknown;
}

const ELEMENT_LISTS = [
  'problems',
  'decisions',
  'modules',
  'buildingBlocks',
  'behaviors',
  'rules',
  'scenarios',
  'actors',
  'manualProcesses',
];

const SLOTS = new Set(['has_state', 'has_input', 'has_output']);

export class Design {
  private constructor(
    readonly name: string,
    readonly description: string,
    readonly elements: ReadonlyMap<string, Element>,
    readonly relations: readonly Relation[],
  ) {}

  static async read(designPath: string, modelPath: string): Promise<Design> {
    const [design, model] = await Promise.all(
      [designPath, modelPath].map(readJson),
    );
    return Design.over(model!, design!);
  }

  static over(model: Json, design: Json): Design {
    return new Design(
      textIn(design.name),
      textIn(design.description),
      mergedElements(model, design),
      mergedRelations(model, design),
    );
  }

  static ofModel(model: Json): Design {
    return Design.over(model, {});
  }

  changed(kind: string, ...changes: Change[]): Element[] {
    const wanted = changes.length > 0 ? changes : ['added', 'modified'];
    return [...this.elements.values()].filter(
      ({ id, change }) => kindOf(id) === kind && wanted.includes(change),
    );
  }

  from(id: string, kind: string): Relation[] {
    return this.live.from.get(`${kind}|${id}`) ?? [];
  }

  to(id: string, kind: string): Relation[] {
    return this.live.to.get(`${kind}|${id}`) ?? [];
  }

  typeOf(id: string): string | undefined {
    return this.elements.get(id)?.type;
  }

  blockOf(behavior: string): string | undefined {
    return this.to(behavior, 'exposes')[0]?.from;
  }

  handlesEvents(block: string): boolean {
    const behaviors = this.from(block, 'exposes');
    return (
      behaviors.length > 0 &&
      behaviors.every(({ to }) =>
        this.from(to, 'has_input').some(
          (slot) => this.typeOf(slot.to) === 'event',
        ),
      )
    );
  }

  isEventHandler(behavior: string): boolean {
    const block = this.blockOf(behavior);
    return (
      block !== undefined &&
      this.typeOf(block) === 'application_service' &&
      this.handlesEvents(block)
    );
  }

  aggregateChangedBy({ id, type }: Element): string | undefined {
    const [, owner, name] = /^(building_block\|\S+) (\S+)$/.exec(id) ?? [];
    if (type !== 'event' || name === 'StateChanged') return undefined;
    return this.typeOf(owner ?? '') === 'aggregate' ? owner : undefined;
  }

  stateChangesOf(aggregate: string): Element[] {
    return this.changed('building_block', 'added').filter(
      (block) => this.aggregateChangedBy(block) === aggregate,
    );
  }

  isUseCase(behavior: string): boolean {
    const block = this.blockOf(behavior);
    return (
      block !== undefined &&
      this.typeOf(block) === 'application_service' &&
      !this.handlesEvents(block)
    );
  }

  moduleOf(block: string): string | undefined {
    return this.to(block, 'module_contains_block')[0]?.from;
  }

  private readonly live = indexed(() => this.relations);
}

export const kindOf = (id: string): string => id.slice(0, id.indexOf('|'));

export const pathOf = (id: string): string => id.slice(id.indexOf('|') + 1);

const relationKeyOf = (relation: Omit<Relation, 'change'>): string =>
  SLOTS.has(relation.kind)
    ? `${relation.kind}|${relation.from}|#${relation.name}`
    : `${relation.kind}|${relation.from}|${relation.to}`;

export async function readJson(path: string): Promise<Json> {
  return JSON.parse(await readFile(path, 'utf8')) as Json;
}

export async function runScript(
  usage: string,
  main: (args: string[]) => Promise<number>,
): Promise<void> {
  try {
    process.exitCode = await main(process.argv.slice(2));
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    console.error(`Usage: ${usage}`);
    process.exitCode = 2;
  }
}

function indexed(relations: () => readonly Relation[]) {
  let index: Record<'from' | 'to', Map<string, Relation[]>> | undefined;
  const build = () => {
    const built = { from: new Map(), to: new Map() };
    for (const relation of relations()) {
      if (relation.change === 'removed') continue;
      for (const end of ['from', 'to'] as const) {
        const key = `${relation.kind}|${relation[end]}`;
        built[end].set(key, [...(built[end].get(key) ?? []), relation]);
      }
    }
    for (const list of built.from.values()) list.sort(byPosition);
    return built;
  };
  return {
    get from() {
      return (index ??= build()).from;
    },
    get to() {
      return (index ??= build()).to;
    },
  };
}

const byPosition = (a: Relation, b: Relation): number =>
  (a.position ?? a.order ?? 0) - (b.position ?? b.order ?? 0);

function mergedElements(model: Json, design: Json): Map<string, Element> {
  const elements = new Map<string, Element>();
  for (const list of ELEMENT_LISTS) {
    for (const item of (model[list] ?? []) as Element[])
      elements.set(item.id, { ...item, change: 'unchanged', changed: [] });
    const set = changeSet(design, list);
    for (const change of ['added', 'modified'] as const)
      for (const item of set[change]) {
        const id = String(item.id);
        const fields = plain(item);
        elements.set(id, {
          name: nameOf(id),
          ...elements.get(id),
          ...fields,
          id,
          change,
          changed: Object.keys(fields).filter((field) => field !== 'id'),
        });
      }
    for (const id of set.removed as unknown as string[])
      elements.set(id, {
        name: nameOf(id),
        ...elements.get(id),
        id,
        change: 'removed',
        changed: [],
      });
  }
  return elements;
}

function mergedRelations(model: Json, design: Json): Relation[] {
  const relations = new Map<string, Relation>();
  for (const item of (model.relations ?? []) as Relation[])
    relations.set(relationKeyOf(item), { ...item, change: 'unchanged' });
  const set = changeSet(design, 'relations');
  for (const change of ['removed', 'added', 'modified'] as const)
    for (const item of set[change]) {
      const relation = plain(item) as unknown as Relation;
      const key = relationKeyOf(relation);
      relations.set(key, { ...relations.get(key), ...relation, change });
    }
  return [...relations.values()];
}

function changeSet(design: Json, list: string) {
  const set = (design[list] ?? {}) as Partial<
    Record<'added' | 'modified' | 'removed', Json[]>
  >;
  return {
    added: set.added ?? [],
    modified: set.modified ?? [],
    removed: set.removed ?? [],
  };
}

function plain(item: Json): Json {
  const fields: Json = {};
  for (const [key, field] of Object.entries(item)) {
    if (typeof field !== 'object' || field === null) fields[key] = field;
    else if ('value' in field) fields[key] = field.value;
  }
  return fields;
}

function nameOf(id: string): string {
  const path = pathOf(id);
  const signature = path.indexOf('(');
  const named = signature < 0 ? path : path.slice(0, signature);
  return path.slice(named.lastIndexOf('.') + 1);
}

const textIn = (value: unknown): string =>
  typeof value === 'string' ? value : '';
