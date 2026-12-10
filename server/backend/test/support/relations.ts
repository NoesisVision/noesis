import type {
  Cardinality,
  Relation,
  SystemModel,
  TypeId,
} from '#backend/app/system-model/system-model';

/*
 * A system model's relations read from one end, the way the specs assert
 * them: a block's state, a behavior's inputs and output, what it extends
 * and what it invokes.
 */

type Built = Pick<SystemModel, 'relations'>;
type Blocks = Pick<SystemModel, 'buildingBlocks'>;

/** A named slot as `[name, to, cardinality]`. */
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

/** The `has_state` of a block as `[name, to, cardinality]`, in the model's order. */
export const stateOf = (model: Built, block: string): Slot[] =>
  from(model, 'has_state', block).map((r) => [r.name, r.to, r.cardinality]);

/** The names of a block's `has_state` that say `sourceOfTruth: false`, in the model's order. */
export const copiedStateOf = (model: Built, block: string): string[] =>
  from(model, 'has_state', block)
    .filter((r) => !r.sourceOfTruth)
    .map((r) => r.name);

/** The `has_collaborator` of a block as `[name, to, cardinality]`, by name. */
export const collaboratorsOf = (model: Built, block: string): Slot[] =>
  from(model, 'has_collaborator', block)
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((r) => [r.name, r.to, r.cardinality]);

/** The `has_input` of a behavior as `[name, to, cardinality]`, by position: as the signature reads. */
export const inputOf = (model: Built, behavior: string): Slot[] =>
  from(model, 'has_input', behavior)
    .sort((a, b) => a.position - b.position)
    .map((r) => [r.name, r.to, r.cardinality]);

/** The `has_output` of a behavior as `[to, cardinality]`: one or none. */
export const outputOf = (
  model: Built,
  behavior: string,
): [to: TypeId, cardinality: Cardinality][] =>
  from(model, 'has_output', behavior).map((r) => [r.to, r.cardinality]);

/** The blocks a block extends, in the model's order. */
export const extendsOf = (model: Built, block: string): string[] =>
  from(model, 'extends', block).map((r) => r.to);

/** The behaviors a behavior invokes, in call order. */
export const invokesOf = (model: Built, behavior: string): string[] =>
  from(model, 'behavior_invokes_behavior', behavior)
    .sort((a, b) => a.order - b.order)
    .map((r) => r.to);

/** The behaviors a behavior invokes, sorted by id: which, not in which order. */
export const invokedTargetsOf = (model: Built, behavior: string): string[] =>
  from(model, 'behavior_invokes_behavior', behavior)
    .map((r) => r.to)
    .sort((a, b) => a.localeCompare(b));

/** The behaviors a block exposes, in the model's order. */
export const exposedBy = (model: Built, block: string): string[] =>
  from(model, 'exposes', block).map((r) => r.to);

/** The modules and blocks a module contains, in the model's order. */
export const containedBy = (model: Built, module: string): string[] => [
  ...from(model, 'module_contains_module', module).map((r) => r.to),
  ...from(model, 'module_contains_block', module).map((r) => r.to),
];

/** The layers a block is in, in the model's order: one or none. */
export const layersHolding = (model: Built, block: string): string[] =>
  model.relations
    .filter((r) => r.kind === 'layer_contains_block' && r.to === block)
    .map((r) => r.from);

/** The blocks a library holds, in the model's order. */
export const blocksOfLibrary = (model: Built, library: string): string[] =>
  from(model, 'library_contains_block', library).map((r) => r.to);

/** The modules built into a deployable unit, in the model's order. */
export const modulesOfUnit = (model: Built, unit: string): string[] =>
  from(model, 'unit_contains_module', unit).map((r) => r.to);

/** The blocks of a module and of the modules below it as `[id, type]`, in the model's order. */
export const blocksUnder = (
  model: Blocks,
  module: string,
): [id: string, type: string][] =>
  model.buildingBlocks
    .filter((b) => b.id.startsWith(`building_block|${module}.`))
    .map((b) => [b.id, b.type]);
