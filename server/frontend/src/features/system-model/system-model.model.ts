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

const field = <T>(value: T) =>
  ({ changed: true, value, author: 'agent' }) as const;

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
      rationale: UNSET,
    })),
  );
}

function relation(found: Relation): DesignedRelation | null {
  switch (found.kind) {
    case 'system_contains_unit':
    case 'module_embeds_library':
    case 'unit_contains_module':
    case 'library_contains_block':
    case 'layer_contains_block':
    case 'container_contains_unit':
      return null;
    case 'has_state':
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
      return { ...found, order: field(found.order) };
    default:
      return found;
  }
}

export function designOf(model: SystemModel): DesignDocument {
  return {
    id: `${model.scanned_at.slice(0, 10)}-${model.name}` as DesignDocId,
    name: model.name,
    description: '',
    problems: added(
      model.problems.map((problem) => ({
        id: problem.id,
        name: field(problem.name),
        stakeholder: field(problem.stakeholder),
        definition: field(problem.definition),
      })),
    ),
    decisions: added(
      model.decisions.map((decision) => ({
        id: decision.id,
        name: field(decision.name),
        circumstances: field(decision.circumstances),
        options: field(decision.options),
        choice: field(decision.choice),
      })),
    ),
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

export const SYSTEM_MODEL_VIEWS = ['model', 'exploration'] as const;
export type SystemModelViewName = (typeof SYSTEM_MODEL_VIEWS)[number];

export const SYSTEM_MODEL_VIEW_LABELS = {
  model: 'Structure',
  exploration: 'Exploration',
} as const satisfies Record<SystemModelViewName, string>;

export const isSystemModelView = (
  value: unknown,
): value is SystemModelViewName =>
  (SYSTEM_MODEL_VIEWS as readonly unknown[]).includes(value);

export interface SystemModelSearch {
  view?: 'exploration';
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
