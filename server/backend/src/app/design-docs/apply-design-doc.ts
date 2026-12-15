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

type ElementChange = 'added' | 'modified' | 'removed';

export interface AppliedDesign {
  model: SystemModel;
  changes: Record<string, ElementChange>;
  designed: string[];
}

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

const NOWHERE: SourceLocation = { path: '', startLine: null, endLine: null };

const NO_TYPE: BuildingBlockKind = 'value_object';

const NO_RULE_KIND: RuleKind = 'validation';

const CONTAINING_RELATION = {
  module: 'module_contains_module',
  building_block: 'module_contains_block',
  behavior: 'exposes',
} as const satisfies Partial<Record<string, Relation['kind']>>;
type ContainedKind = keyof typeof CONTAINING_RELATION;

const CONTAINMENT_KINDS: ReadonlySet<string> = new Set(
  Object.values(CONTAINING_RELATION),
);

export const emptyModelFor = (name: string): SystemModel => ({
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

const valueOf = <T>(field: DesignDocField<T>): T | undefined =>
  field.changed ? field.value : undefined;

const kindOf = (id: string): string => id.slice(0, id.indexOf('|'));

const isContained = (kind: string): kind is ContainedKind =>
  kind in CONTAINING_RELATION;

function parentOf(id: string): string | null {
  const element = id as ElementId;
  if (ElementId.isBehavior(element)) return BuildingBlockId.containing(element);
  if (ElementId.isBuildingBlock(element)) return ModuleId.containing(element);
  if (ElementId.isModule(element)) return ModuleId.parentOf(element);
  return null;
}

interface Scanned {
  id: string;
  name: string;
  source: SourceLocation;
}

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

const conjured = (id: string) => ({
  name: ElementId.nameOf(id as ElementId),
  source: NOWHERE,
});

interface ChangeSetOf<Item, Key = string> {
  added: Item[];
  modified?: Item[];
  removed: Key[];
}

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

function relationOf(
  designed: DesignedRelation,
  base: Relation | undefined,
): Relation {
  const was = (base ?? {}) as Partial<Record<string, unknown>>;
  switch (designed.kind) {
    case 'has_state':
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

const DESIGNED_KINDS: ReadonlySet<string> = new Set([
  'module',
  'building_block',
  'behavior',
  'actor',
  'manual_process',
]);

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
