import { BuildingBlockId, ElementId, ModuleId } from '#backend/app/element-id';
import { relationKeyOf } from '#backend/app/system-model/relation-key';
import type {
  BuildingBlockKind,
  Relation,
  RuleKind,
  ScannedActor,
  ScannedBehavior,
  ScannedBuildingBlock,
  ScannedDomainModule,
  ScannedManualProcess,
  ScannedRule,
  ScannedScenario,
  SourceLocation,
  SystemModel,
} from '#backend/app/system-model/system-model';
import type { SystemModelId } from '#backend/app/system-model/system-model-id';
import type {
  DesignDocumentContent,
  DesignedRelation,
  DesignedRelationKey,
} from './design-doc';
import type { DesignDocField } from './design-doc-field';

/*
 * A design laid over the model it changes: the system model as it would be
 * with the design done. A design names the model's elements by the model's
 * own ids, so the two are merged by id. What the design adds is put in; what
 * it modifies is the model's element with the fields the design writes
 * written over it — a modified element may write nothing but its id; what it
 * removes stays in, marked, so a reader can show it as removed, and
 * `withoutRemoved` takes it out. A relation the design removes is left out.
 *
 * An ancestor neither the design nor the model holds is conjured, and so is
 * the containment that places an element under its parent, which the ids
 * already say.
 *
 * The one merge of a design into a model: the page draws it, and the
 * dependencies of a design are read off it.
 */

/** What a design does to an element it names. */
type ElementChange = 'added' | 'modified' | 'removed';

export interface AppliedDesign {
  /** The model with the design applied, what it removes still in. */
  model: SystemModel;
  /** What the design does to each element it names, by id; an element it leaves alone is absent. */
  changes: Record<string, ElementChange>;
  /**
   * The modules, building blocks, behaviors, actors and manual processes the
   * design speaks of: those it adds, modifies or removes, and those a
   * relation it changes hangs from. Rules and scenarios are never in it.
   */
  designed: string[];
}

/** The parts of a design document the merge reads. */
export type DesignToApply = Pick<
  DesignDocumentContent,
  | 'modules'
  | 'buildingBlocks'
  | 'behaviors'
  | 'rules'
  | 'scenarios'
  | 'actors'
  | 'manualProcesses'
  | 'relations'
>;

/** Where an element the design adds was found: nowhere yet. */
const NOWHERE: SourceLocation = { path: '', startLine: null, endLine: null };

/** A building block's type, when neither the design nor the model gives one. */
const NO_TYPE: BuildingBlockKind = 'value_object';

/** A rule's kind, when neither the design nor the model gives one. */
const NO_RULE_KIND: RuleKind = 'validation';

/** The relation that places each kind of element under its parent: the tree of modules, building blocks and behaviors. */
const CONTAINING_RELATION = {
  module: 'module_contains_module',
  building_block: 'module_contains_block',
  behavior: 'exposes',
} as const satisfies Partial<Record<string, Relation['kind']>>;
type ContainedKind = keyof typeof CONTAINING_RELATION;

const CONTAINMENT_KINDS: ReadonlySet<string> = new Set(
  Object.values(CONTAINING_RELATION),
);

/** The model under a design when nothing is scanned yet: none, so the design is laid over nothing. */
export const emptyModelFor = (name: string): SystemModel => ({
  // No scan, so no id of one: the empty model is never stored.
  id: '' as SystemModelId,
  name,
  scanned_at: '',
  commit: null,
  modules: [],
  buildingBlocks: [],
  behaviors: [],
  rules: [],
  scenarios: [],
  actors: [],
  manualProcesses: [],
  deployableUnits: [],
  libraries: [],
  layers: [],
  deploymentContainers: [],
  relations: [],
});

/** A field's value, when the design writes one. */
const valueOf = <T>(field: DesignDocField<T>): T | undefined =>
  field.changed ? field.value : undefined;

const kindOf = (id: string): string => id.slice(0, id.indexOf('|'));

const isContained = (kind: string): kind is ContainedKind =>
  kind in CONTAINING_RELATION;

/** The element an element of the tree hangs under, as its id says; null for a root module. */
function parentOf(id: string): string | null {
  const element = id as ElementId;
  if (ElementId.isBehavior(element)) return BuildingBlockId.containing(element);
  if (ElementId.isBuildingBlock(element)) return ModuleId.containing(element);
  if (ElementId.isModule(element)) return ModuleId.parentOf(element);
  return null;
}

/** What every element of the model carries. */
interface Scanned {
  id: string;
  name: string;
  source: SourceLocation;
}

/** What a design writes of every element: its id and, as fields, its name. */
interface Written {
  id: string;
  name: DesignDocField<string>;
}

const scannedOf = (written: Written, base: Scanned | undefined) => ({
  name:
    valueOf(written.name) ??
    base?.name ??
    ElementId.nameOf(written.id as ElementId),
  source: base?.source ?? NOWHERE,
});

/** An element the design names only by id, which the model does not hold. */
const conjured = (id: string) => ({
  name: ElementId.nameOf(id as ElementId),
  source: NOWHERE,
});

/** A change set of one collection, as the design document holds it. */
interface ChangeSetOf<Item, Key = string> {
  added: Item[];
  modified?: Item[];
  removed: Key[];
}

/**
 * One collection of the model with what the design does to it: each item
 * written over the model's, in the model's order, then the ones it adds.
 */
function merged<Element extends Scanned, Item extends Written>(
  scanned: readonly Element[],
  set: ChangeSetOf<Item>,
  apply: (item: Item, base: Element | undefined) => Element,
  conjure: (id: string) => Element,
  changes: Record<string, ElementChange>,
): Element[] {
  const byId = new Map<string, Element>(
    scanned.map((element) => [element.id, element]),
  );
  for (const item of set.added) {
    byId.set(item.id, apply(item, byId.get(item.id)));
    changes[item.id] = 'added';
  }
  for (const item of set.modified ?? []) {
    byId.set(item.id, apply(item, byId.get(item.id)));
    changes[item.id] = 'modified';
  }
  for (const id of set.removed) {
    if (!byId.has(id)) byId.set(id, conjure(id));
    changes[id] = 'removed';
  }
  return [...byId.values()];
}

/**
 * A relation as the model holds one: the design's fields read for their
 * values, a field it leaves alone read from the model's relation it
 * modifies.
 */
function relationOf(
  designed: DesignedRelation,
  base: Relation | undefined,
): Relation {
  const was = (base ?? {}) as Partial<Record<string, unknown>>;
  switch (designed.kind) {
    case 'has_state':
      // A design holds no `sourceOfTruth`: a state it changes keeps the model's, one it adds is its own.
      return {
        ...designed,
        to: valueOf(designed.to) ?? was.to,
        cardinality: valueOf(designed.cardinality) ?? was.cardinality,
        sourceOfTruth: was.sourceOfTruth ?? true,
      } as Relation;
    case 'has_output':
      return {
        ...designed,
        to: valueOf(designed.to) ?? was.to,
        cardinality: valueOf(designed.cardinality) ?? was.cardinality,
      } as Relation;
    case 'has_input':
      return {
        ...designed,
        to: valueOf(designed.to) ?? was.to,
        cardinality: valueOf(designed.cardinality) ?? was.cardinality,
        position: valueOf(designed.position) ?? was.position,
      } as Relation;
    case 'behavior_invokes_behavior':
      return {
        ...designed,
        order: valueOf(designed.order) ?? was.order ?? 0,
      } as Relation;
    default:
      return designed;
  }
}

/**
 * The model's relations with the design's: every one the design adds,
 * modifies or removes is taken out by its key, then the ones it writes are
 * put back in. A call joined twice keeps both, as long as the design leaves
 * it alone.
 */
function mergedRelations(
  scanned: readonly Relation[],
  set: ChangeSetOf<DesignedRelation, DesignedRelationKey>,
): Relation[] {
  const touched = new Set(
    [...set.added, ...(set.modified ?? []), ...set.removed].map(relationKeyOf),
  );
  const bases = new Map(
    scanned.map((relation) => [relationKeyOf(relation), relation]),
  );
  return [
    ...scanned.filter((relation) => !touched.has(relationKeyOf(relation))),
    ...[...set.added, ...(set.modified ?? [])].map((designed) =>
      relationOf(designed, bases.get(relationKeyOf(designed))),
    ),
  ];
}

/** The kinds of element `designed` names. */
const DESIGNED_KINDS: ReadonlySet<string> = new Set([
  'module',
  'building_block',
  'behavior',
  'actor',
  'manual_process',
]);

/** The model as it would be with the design done, what it removes still in and marked. */
export function applyDesignDoc(
  model: SystemModel,
  doc: DesignToApply,
): AppliedDesign {
  const changes: Record<string, ElementChange> = {};
  const modules = merged<
    ScannedDomainModule,
    DesignToApply['modules']['added'][number]
  >(
    model.modules,
    doc.modules,
    (item, base) => ({
      id: item.id,
      ...scannedOf(item, base),
      definition: valueOf(item.definition) ?? base?.definition ?? null,
    }),
    (id) => ({ id: id as ModuleId, ...conjured(id), definition: null }),
    changes,
  );
  const buildingBlocks = merged<
    ScannedBuildingBlock,
    DesignToApply['buildingBlocks']['added'][number]
  >(
    model.buildingBlocks,
    doc.buildingBlocks,
    (item, base) => ({
      id: item.id,
      ...scannedOf(item, base),
      definition: valueOf(item.definition) ?? base?.definition ?? null,
      type: valueOf(item.type) ?? base?.type ?? NO_TYPE,
    }),
    (id) => ({
      id: id as BuildingBlockId,
      ...conjured(id),
      definition: null,
      type: NO_TYPE,
    }),
    changes,
  );
  const behaviors = merged<
    ScannedBehavior,
    DesignToApply['behaviors']['added'][number]
  >(
    model.behaviors,
    doc.behaviors,
    (item, base) => ({
      id: item.id,
      ...scannedOf(item, base),
      definition: valueOf(item.definition) ?? base?.definition ?? null,
    }),
    (id) => ({
      id: id as ScannedBehavior['id'],
      ...conjured(id),
      definition: null,
    }),
    changes,
  );
  const rules = merged<ScannedRule, DesignToApply['rules']['added'][number]>(
    model.rules,
    doc.rules,
    (item, base) => ({
      id: item.id,
      ...scannedOf(item, base),
      description: valueOf(item.description) ?? base?.description ?? null,
      kind: valueOf(item.kind) ?? base?.kind ?? NO_RULE_KIND,
    }),
    (id) => ({
      id: id as ScannedRule['id'],
      ...conjured(id),
      description: null,
      kind: NO_RULE_KIND,
    }),
    changes,
  );
  const scenarios = merged<
    ScannedScenario,
    DesignToApply['scenarios']['added'][number]
  >(
    model.scenarios,
    doc.scenarios,
    (item, base) => ({
      id: item.id,
      ...scannedOf(item, base),
      description: valueOf(item.description) ?? base?.description ?? null,
      steps: valueOf(item.steps) ?? base?.steps ?? [],
      examples: base?.examples ?? null,
    }),
    (id) => ({
      id: id as ScannedScenario['id'],
      ...conjured(id),
      description: null,
      steps: [] as unknown as ScannedScenario['steps'],
      examples: null,
    }),
    changes,
  );
  const actors = merged<ScannedActor, DesignToApply['actors']['added'][number]>(
    model.actors,
    doc.actors,
    (item, base) => ({
      id: item.id,
      ...scannedOf(item, base),
      definition: valueOf(item.definition) ?? base?.definition ?? null,
    }),
    (id) => ({
      id: id as ScannedActor['id'],
      ...conjured(id),
      definition: null,
    }),
    changes,
  );
  const manualProcesses = merged<
    ScannedManualProcess,
    DesignToApply['manualProcesses']['added'][number]
  >(
    model.manualProcesses,
    doc.manualProcesses,
    (item, base) => ({
      id: item.id,
      ...scannedOf(item, base),
      definition: valueOf(item.definition) ?? base?.definition ?? null,
    }),
    (id) => ({
      id: id as ScannedManualProcess['id'],
      ...conjured(id),
      definition: null,
    }),
    changes,
  );

  // The ancestors no one holds, conjured unmarked.
  const held = new Set<string>(
    [...modules, ...buildingBlocks, ...behaviors].map(({ id }) => id),
  );
  const missing: string[] = [];
  for (const id of held)
    for (
      let up = parentOf(id);
      up !== null && !held.has(up);
      up = parentOf(up)
    ) {
      held.add(up);
      missing.push(up);
    }
  for (const id of missing)
    if (kindOf(id) === 'module')
      modules.push({ id: id as ModuleId, ...conjured(id), definition: null });
    else if (kindOf(id) === 'building_block')
      buildingBlocks.push({
        id: id as BuildingBlockId,
        ...conjured(id),
        definition: null,
        type: NO_TYPE,
      });

  // Containment the ids say and no relation writes.
  const relations = mergedRelations(model.relations, doc.relations);
  const placed = new Set<string>(
    relations
      .filter(({ kind }) => CONTAINMENT_KINDS.has(kind))
      .map(({ to }) => to),
  );
  for (const id of held) {
    const kind = kindOf(id);
    const parent = parentOf(id);
    if (placed.has(id) || parent === null || !isContained(kind)) continue;
    relations.push({
      kind: CONTAINING_RELATION[kind],
      from: parent,
      to: id,
    } as Relation);
  }

  // What the design speaks of: what it names, and what a relation it
  // changes hangs from, of what the model now holds.
  const holds = new Set<string>([
    ...held,
    ...actors.map(({ id }) => id),
    ...manualProcesses.map(({ id }) => id),
  ]);
  const owners = [
    ...doc.relations.added,
    ...doc.relations.modified,
    ...doc.relations.removed,
  ].map(({ from }) => from);
  const designed = [...new Set([...Object.keys(changes), ...owners])].filter(
    (id) => holds.has(id) && DESIGNED_KINDS.has(kindOf(id)),
  );

  return {
    model: {
      ...model,
      modules,
      buildingBlocks,
      behaviors,
      rules,
      scenarios,
      actors,
      manualProcesses,
      relations,
    },
    changes,
    designed,
  };
}

/** The model the design leaves: what it removes taken out, with every relation from or to it. */
export function withoutRemoved({ model, changes }: AppliedDesign): SystemModel {
  const kept = <Element extends { id: string }>(elements: Element[]) =>
    elements.filter(({ id }) => changes[id] !== 'removed');
  return {
    ...model,
    modules: kept(model.modules),
    buildingBlocks: kept(model.buildingBlocks),
    behaviors: kept(model.behaviors),
    rules: kept(model.rules),
    scenarios: kept(model.scenarios),
    actors: kept(model.actors),
    manualProcesses: kept(model.manualProcesses),
    relations: model.relations.filter(
      ({ from, to }) =>
        changes[from] !== 'removed' && changes[to] !== 'removed',
    ),
  };
}
