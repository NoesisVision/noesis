import type { DesignDocId } from '#backend/app/design-docs/design-doc-id.ts';
import type {
  DesignDocument,
  DesignedRelation,
} from '#backend/app/design-docs/design-doc.ts';
import type {
  Relation,
  ScannedRule,
  ScannedScenario,
  SystemModel,
} from '#backend/app/system-model/system-model.ts';

/*
 * The scanned model read as the design documents are read: every element it
 * holds written out in full, so the model tree and the element panel show it
 * as they show a design. Nothing here is a change — the reader marks every
 * row unchanged — so the change sets only carry what the scan found.
 */

/** A value as a design document holds one. */
const field = <T>(value: T) =>
  ({ changed: true, value, author: 'agent' }) as const;

/** A field the scan has nothing for. */
const UNSET = { changed: false } as const;

const optional = <T>(value: T | null) =>
  value === null ? UNSET : field(value);

const added = <T>(items: T[]) => ({ added: items, removed: [], modified: [] });

function scenarios(found: ScannedScenario[]) {
  return added(
    found.map((scenario) => ({
      id: scenario.id,
      name: field(scenario.name),
      description: optional(scenario.description),
      steps: field(scenario.steps),
    })),
  );
}

function rules(found: ScannedRule[]) {
  return added(
    found.map((rule) => ({
      id: rule.id,
      name: field(rule.name),
      kind: field(rule.kind),
      description: optional(rule.description),
      needs: field([]),
      rationale: UNSET,
    })),
  );
}

/**
 * A relation as a design document holds one: what may change in place as a
 * field. Null for a kind a design document does not hold yet.
 */
function relation(found: Relation): DesignedRelation | null {
  switch (found.kind) {
    case 'unit_contains_module':
    case 'library_contains_block':
    case 'layer_contains_block':
    case 'container_contains_unit':
    case 'has_collaborator':
      return null;
    case 'has_state':
      // A design holds no `sourceOfTruth`: only a scan reads it from the code.
      return {
        kind: found.kind,
        from: found.from,
        name: found.name,
        to: field(found.to),
        cardinality: field(found.cardinality),
      };
    case 'has_output':
      return {
        ...found,
        to: field(found.to),
        cardinality: field(found.cardinality),
      };
    case 'has_input':
      return {
        ...found,
        to: field(found.to),
        cardinality: field(found.cardinality),
        position: field(found.position),
      };
    case 'behavior_invokes_behavior':
    case 'process_invokes_behavior':
      return { ...found, order: field(found.order) };
    default:
      return found;
  }
}

export function designOf(model: SystemModel): DesignDocument {
  return {
    // Not a document the graph holds: the id only keys what the reader keeps.
    id: `${model.scanned_at.slice(0, 10)}-${model.name}` as DesignDocId,
    name: model.name,
    description: '',
    needs: added([]),
    modules: added(
      model.modules.map((module) => ({
        id: module.id,
        name: field(module.name),
        definition: optional(module.definition),
        diagram: UNSET,
      })),
    ),
    buildingBlocks: added(
      model.buildingBlocks.map((block) => ({
        id: block.id,
        name: field(block.name),
        type: field(block.type),
        definition: optional(block.definition),
        diagram: UNSET,
      })),
    ),
    behaviors: added(
      model.behaviors.map((behavior) => ({
        id: behavior.id,
        name: field(behavior.name),
        definition: optional(behavior.definition),
        diagram: UNSET,
      })),
    ),
    rules: rules(model.rules),
    scenarios: scenarios(model.scenarios),
    actors: added(
      model.actors.map((actor) => ({
        id: actor.id,
        name: field(actor.name),
        definition: optional(actor.definition),
      })),
    ),
    manualProcesses: added(
      model.manualProcesses.map((process) => ({
        id: process.id,
        name: field(process.name),
        definition: optional(process.definition),
      })),
    ),
    relations: added(model.relations.flatMap((found) => relation(found) ?? [])),
    implemented: true,
    implementedAt: model.scanned_at,
  };
}

/** The ways the scanned model is read: as the model tree, or explored as a diagram. */
export const SYSTEM_MODEL_VIEWS = ['model', 'exploration'] as const;
export type SystemModelViewName = (typeof SYSTEM_MODEL_VIEWS)[number];

/**
 * What each view is called, as a design document's are: the model's tree
 * reads as its structure, so it is not mistaken for the exploration, which
 * draws the same model; its address keeps the name `model`.
 */
export const SYSTEM_MODEL_VIEW_LABELS = {
  model: 'Structure',
  exploration: 'Exploration',
} as const satisfies Record<SystemModelViewName, string>;

export const isSystemModelView = (
  value: unknown,
): value is SystemModelViewName =>
  (SYSTEM_MODEL_VIEWS as readonly unknown[]).includes(value);

/** Where the reader is in the model, as the address names it; no view is the model. */
export interface SystemModelSearch {
  view?: 'exploration';
  /** The layer or deployable unit explored on its own; none is the whole model. */
  slice?: string;
  node?: string;
  q?: string;
}

const word = (value: unknown) =>
  typeof value === 'string' && value !== '' ? value : undefined;

export const systemModelSearch = (
  search: Record<string, unknown>,
): SystemModelSearch => ({
  view: search.view === 'exploration' ? 'exploration' : undefined,
  slice: word(search.slice),
  node: word(search.node),
  q: word(search.q),
});
