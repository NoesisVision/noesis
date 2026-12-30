import {
  BUILDING_BLOCK_PURPOSES,
  type Cardinality,
  type Relation,
  type SystemModel,
  type TypeId,
} from '#backend/app/system-model/system-model';

type Built = Pick<SystemModel, 'relations'>;
type Blocks = Pick<SystemModel, 'buildingBlocks'>;

type Slot = [name: string, to: TypeId, cardinality: Cardinality];

const from = <K extends Relation['kind']>(
  model: Built,
  kind: K,
  id: string,
): Extract<Relation, { kind: K }>[] =>
  model.relations.filter(
    (r): r is Extract<Relation, { kind: K }> =>
      r.kind === kind && r.from === id,
  );

export const stateOf = (model: Built, block: string): Slot[] =>
  from(model, 'has_state', block).map((r) => [r.name, r.to, r.cardinality]);

export const copiedStateOf = (model: Built, block: string): string[] =>
  from(model, 'has_state', block)
    .filter((r) => !r.sourceOfTruth)
    .map((r) => r.name);

export const workersHeldBy = (
  model: Built & Blocks,
): [kind: Relation['kind'], from: string, to: string][] => {
  const blocks = new Map<string, string>(
    model.buildingBlocks.map(({ id, type }) => [
      id,
      BUILDING_BLOCK_PURPOSES[type],
    ]),
  );
  return model.relations.flatMap((r) =>
    r.kind !== 'extends' && blocks.has(r.from) && blocks.get(r.to) === 'work'
      ? [[r.kind, r.from, r.to]]
      : [],
  );
};

export const inputOf = (model: Built, behavior: string): Slot[] =>
  from(model, 'has_input', behavior)
    .sort((a, b) => a.position - b.position)
    .map((r) => [r.name, r.to, r.cardinality]);

export const outputOf = (
  model: Built,
  behavior: string,
): [to: TypeId, cardinality: Cardinality][] =>
  from(model, 'has_output', behavior).map((r) => [r.to, r.cardinality]);

export const extendsOf = (model: Built, block: string): string[] =>
  from(model, 'extends', block).map((r) => r.to);

export const invokesOf = (model: Built, behavior: string): string[] =>
  from(model, 'behavior_invokes_behavior', behavior)
    .sort((a, b) => a.order - b.order)
    .map((r) => r.to);

export const invokedTargetsOf = (model: Built, behavior: string): string[] =>
  from(model, 'behavior_invokes_behavior', behavior)
    .map((r) => r.to)
    .sort((a, b) => a.localeCompare(b));

export const exposedBy = (model: Built, block: string): string[] =>
  from(model, 'exposes', block).map((r) => r.to);

export const containedBy = (model: Built, module: string): string[] => [
  ...from(model, 'module_contains_module', module).map((r) => r.to),
  ...from(model, 'module_contains_block', module).map((r) => r.to),
];

export const layersHolding = (model: Built, block: string): string[] =>
  model.relations
    .filter((r) => r.kind === 'layer_contains_block' && r.to === block)
    .map((r) => r.from);

export const blocksOfLibrary = (model: Built, library: string): string[] =>
  from(model, 'library_contains_block', library).map((r) => r.to);

export const librariesEmbeddedBy = (model: Built, module: string): string[] =>
  from(model, 'module_embeds_library', module).map((r) => r.to);

export const modulesEmbedding = (model: Built, library: string): string[] =>
  model.relations
    .filter((r) => r.kind === 'module_embeds_library' && r.to === library)
    .map((r) => r.from);

export const modulesOfUnit = (model: Built, unit: string): string[] =>
  from(model, 'unit_contains_module', unit).map((r) => r.to);

export const blocksUnder = (
  model: Blocks,
  module: string,
): [id: string, type: string][] =>
  model.buildingBlocks
    .filter((b) => b.id.startsWith(`building_block|${module}.`))
    .map((b) => [b.id, b.type]);
