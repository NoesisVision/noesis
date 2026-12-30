import { z } from 'zod';
import type { Clock } from '#backend/app/clock';
import {
  ActorId,
  BehaviorId,
  BuildingBlockId,
  DecisionId,
  ElementId,
  ElementName,
  ManualProcessId,
  ModuleId,
  ProblemId,
  RuleId,
  ScenarioId,
} from '#backend/app/element-id';
import {
  type RelationKey,
  relationKeyOf,
} from '#backend/app/system-model/relation-key';
import {
  BehaviorGovernsRuleRelation,
  BehaviorInvokesBehaviorRelation,
  BuildingBlockKind,
  Cardinality,
  DecisionChoice,
  DecisionCircumstances,
  DecisionOptions,
  DecisionShapesElementRelation,
  DecisionSolvesProblemRelation,
  ExposesRelation,
  ExtendsRelation,
  HasInputRelation,
  HasOutputRelation,
  ActorInvokesBehaviorRelation,
  HasStateRelation,
  ManualProcessInvokesBehaviorRelation,
  ModuleContainsBlockRelation,
  ModuleContainsModuleRelation,
  ProcessGovernsRuleRelation,
  RuleKind,
  ScenarioIllustratesManualProcessRelation,
  ScenarioIllustratesRuleRelation,
  ScenarioSteps,
  type SystemModel,
  TypeId,
} from '#backend/app/system-model/system-model';
import { type ChangedDesignDocField, DesignDocField } from './design-doc-field';
import { DesignDocId } from './design-doc-id';
import { MermaidSource } from './mermaid-source';

export const DesignedProblem = z
  .strictObject({
    id: ProblemId,
    name: DesignDocField(ElementName),
    stakeholder: DesignDocField(z.string().describe('Who has the problem.')),
    definition: DesignDocField(z.string()),
  })
  .describe(
    "A business problem the system should solve, in the words of the people who have it: the job to be done or the pain, never a solution to it; 'decision_solves_problem' relations name the decisions that solve it.",
  );
export type DesignedProblem = z.infer<typeof DesignedProblem>;

export const DesignedDecision = z
  .strictObject({
    id: DecisionId,
    name: DesignDocField(ElementName),
    circumstances: DesignDocField(DecisionCircumstances),
    options: DesignDocField(DecisionOptions),
    choice: DesignDocField(DecisionChoice),
  })
  .describe(
    "A choice between options, with the circumstances it was made in; 'decision_solves_problem' relations name the problems it solves, 'decision_shapes_element' relations the elements it shapes, in the design or the model.",
  );
export type DesignedDecision = z.infer<typeof DesignedDecision>;

export const DesignedScenario = z
  .strictObject({
    id: ScenarioId,
    name: DesignDocField(ElementName),
    description: DesignDocField(z.string()),
    steps: DesignDocField(ScenarioSteps),
  })
  .describe(
    "An example of a rule or a manual process, as the test of a spec it becomes: its steps are the test's Given, When and Then steps. Its id is the path of what it illustrates and its name: a rule's path, or a manual process's name. A 'scenario_illustrates_rule' or a 'scenario_illustrates_manual_process' relation joins it to what it illustrates.",
  );
export type DesignedScenario = z.infer<typeof DesignedScenario>;

const designedSlot = <To extends z.ZodType>(to: To) => ({
  to: DesignDocField(to),
  cardinality: DesignDocField(Cardinality),
});
export const DesignedRelation = z.discriminatedUnion('kind', [
  ModuleContainsModuleRelation,
  ModuleContainsBlockRelation,
  ExtendsRelation,
  HasStateRelation.omit({ sourceOfTruth: true }).extend(designedSlot(TypeId)),
  ExposesRelation,
  HasInputRelation.extend({
    ...designedSlot(TypeId),
    position: DesignDocField(HasInputRelation.shape.position),
  }),
  HasOutputRelation.extend(designedSlot(TypeId)),
  BehaviorInvokesBehaviorRelation.extend({
    order: DesignDocField(BehaviorInvokesBehaviorRelation.shape.order),
  }),
  ManualProcessInvokesBehaviorRelation,
  ActorInvokesBehaviorRelation,
  BehaviorGovernsRuleRelation,
  ProcessGovernsRuleRelation,
  ScenarioIllustratesRuleRelation,
  ScenarioIllustratesManualProcessRelation,
  DecisionSolvesProblemRelation,
  DecisionShapesElementRelation,
]);
export type DesignedRelation = z.infer<typeof DesignedRelation>;

export const DesignedRelationKey = z
  .discriminatedUnion('kind', [
    ModuleContainsModuleRelation.pick({ kind: true, from: true, to: true }),
    ModuleContainsBlockRelation.pick({ kind: true, from: true, to: true }),
    ExtendsRelation.pick({ kind: true, from: true, to: true }),
    HasStateRelation.pick({ kind: true, from: true, to: true, name: true }),
    ExposesRelation.pick({ kind: true, from: true, to: true }),
    HasInputRelation.pick({ kind: true, from: true, to: true, name: true }),
    HasOutputRelation.pick({ kind: true, from: true, to: true, name: true }),
    BehaviorInvokesBehaviorRelation.pick({ kind: true, from: true, to: true }),
    ManualProcessInvokesBehaviorRelation.pick({
      kind: true,
      from: true,
      to: true,
    }),
    ActorInvokesBehaviorRelation.pick({ kind: true, from: true, to: true }),
    BehaviorGovernsRuleRelation.pick({ kind: true, from: true, to: true }),
    ProcessGovernsRuleRelation.pick({ kind: true, from: true, to: true }),
    ScenarioIllustratesRuleRelation.pick({ kind: true, from: true, to: true }),
    ScenarioIllustratesManualProcessRelation.pick({
      kind: true,
      from: true,
      to: true,
    }),
    DecisionSolvesProblemRelation.pick({ kind: true, from: true, to: true }),
    DecisionShapesElementRelation.pick({ kind: true, from: true, to: true }),
  ])
  .describe(
    "What a design removes a relation by: its kind and both ends, and for a named slot ('has_state', 'has_input', 'has_output') its name too, so the key says what was removed in full.",
  );
export type DesignedRelationKey = z.infer<typeof DesignedRelationKey>;

export const DesignedRule = z
  .strictObject({
    id: RuleId,
    name: DesignDocField(ElementName),
    kind: DesignDocField(RuleKind),
    description: DesignDocField(z.string()),
    rationale: DesignDocField(z.string()),
  })
  .describe(
    "A rule a behavior follows, as the Gherkin `Rule:` it becomes: its name the `Rule:` line, its description the text under it, its kind the tag on it. Its id is the path of the module of the behavior that governs it, then its name; a 'behavior_governs_rule' relation from each behavior that follows it joins them, a 'process_governs_rule' from each manual process that does.",
  );
export type DesignedRule = z.infer<typeof DesignedRule>;

export const DesignedDomainModule = z.strictObject({
  id: ModuleId,
  name: DesignDocField(ElementName),
  definition: DesignDocField(z.string()),
  diagram: DesignDocField(MermaidSource),
});
export type DesignedDomainModule = z.infer<typeof DesignedDomainModule>;

export const DesignedBuildingBlock = z.strictObject({
  id: BuildingBlockId,
  name: DesignDocField(ElementName),
  type: DesignDocField(BuildingBlockKind),
  definition: DesignDocField(z.string()),
  diagram: DesignDocField(MermaidSource),
});
export type DesignedBuildingBlock = z.infer<typeof DesignedBuildingBlock>;

export const DesignedBehavior = z.strictObject({
  id: BehaviorId,
  name: DesignDocField(ElementName),
  definition: DesignDocField(z.string()),
  diagram: DesignDocField(MermaidSource),
});
export type DesignedBehavior = z.infer<typeof DesignedBehavior>;

export const DesignedActor = z
  .strictObject({
    id: ActorId,
    name: DesignDocField(ElementName),
    definition: DesignDocField(z.string()),
  })
  .describe(
    "A person or role outside the code who drives the system: 'actor_invokes_behavior' relations name the behaviors they invoke.",
  );
export type DesignedActor = z.infer<typeof DesignedActor>;

export const DesignedManualProcess = z
  .strictObject({
    id: ManualProcessId,
    name: DesignDocField(ElementName),
    definition: DesignDocField(z.string()),
  })
  .describe(
    "Work actors do by hand, outside the code: its 'manual_process_invokes_behavior' relations are the behaviors it invokes, its 'process_governs_rule' relations the rules the actors keep by hand, and its scenarios ('scenario_illustrates_manual_process') show how it goes.",
  );
export type DesignedManualProcess = z.infer<typeof DesignedManualProcess>;

export const DesignChanges = z.strictObject({
  problems: changeSet(DesignedProblem, ProblemId),
  decisions: changeSet(DesignedDecision, DecisionId),
  modules: changeSet(DesignedDomainModule, ModuleId),
  buildingBlocks: changeSet(DesignedBuildingBlock, BuildingBlockId),
  behaviors: changeSet(DesignedBehavior, BehaviorId),
  rules: changeSet(DesignedRule, RuleId),
  scenarios: changeSet(DesignedScenario, ScenarioId),
  actors: changeSet(DesignedActor, ActorId),
  manualProcesses: changeSet(DesignedManualProcess, ManualProcessId),
  relations: changeSet(DesignedRelation, DesignedRelationKey).describe(
    "The relations the design adds, removes or changes between elements of the design or the model: what a module contains ('module_contains_module', 'module_contains_block'), what a block extends, holds ('has_state') and exposes, what a behavior takes ('has_input'), gives back ('has_output') and calls ('behavior_invokes_behavior'), which rules a behavior follows ('behavior_governs_rule') or a manual process keeps by hand ('process_governs_rule'), which scenarios illustrate a rule ('scenario_illustrates_rule') or a manual process ('scenario_illustrates_manual_process'), which behaviors a manual process invokes ('manual_process_invokes_behavior'), which behaviors an actor invokes ('actor_invokes_behavior'), which problems a decision solves ('decision_solves_problem') and which elements it shapes ('decision_shapes_element'). Both ends of an added or modified relation exist, in the design or the model; a containment or an illustration agrees with the ids, whose paths already say what holds what; an added rule is governed by a behavior or a manual process.",
  ),
});
export type DesignChanges = z.infer<typeof DesignChanges>;

const designDocumentSchema = z.strictObject({
  id: DesignDocId.describe(
    "The design document id: its creation date, then its name as lower-case kebab-case, e.g. '2026-09-24-partial-refunds'; unique within the change. Minted by the server when the design document is created and never changed, even when the name is.",
  ),
  name: z.string().describe('The design document name.'),
  description: z
    .string()
    .describe(
      "The design's overview, read first when it is opened: a short guide to its changes in the model, from the general to the particular, in Markdown of at most about 60 lines and no diagrams. States facts the design shows or its sources state, and cites the source for every reason. Links elements with 'noesis:' and the element's id, e.g. '[Refund](noesis:building_block|sales.refunds.Refund)', an id with a space in angle brackets, e.g. '[Paid orders only](<noesis:rule|sales.orders.Paid orders only>)', and problems the same way, e.g. '[Slow refunds](<noesis:problem|Slow refunds>)'.",
    ),
  ...DesignChanges.shape,
  implemented: z
    .boolean()
    .default(false)
    .describe('Whether the design is marked as implemented.'),
  implementedAt: z.iso
    .datetime()
    .nullable()
    .default(null)
    .describe(
      'When the design was marked as implemented, as an ISO 8601 UTC instant the server stamps. Null while it is not, and on a design marked before the server kept the time.',
    ),
});

export const DesignDocument = Object.assign(designDocumentSchema, {
  validateHumanEdited: rulesOfEveryDesign,
  validateAgentGenerated: (
    document: DesignChanges,
    systemModel?: SystemModel,
    before?: DesignChanges,
  ): DesignDocViolation[] => [
    ...rulesOfEveryDesign(document, systemModel),
    ...humanAuthoredFieldsNotKept(document, before),
    ...diagramsInDefinitions(document),
  ],
});
export type DesignDocument = z.infer<typeof designDocumentSchema>;

export interface DesignDocViolation {
  path: string;
  reason:
    | 'changedInGreenField'
    | 'unknownElement'
    | 'unchangedFieldInAddedItem'
    | 'humanAuthor'
    | 'diagramInDefinition'
    | 'ungovernedRule'
    | 'uncontained'
    | 'unknownRelationEnd'
    | 'containmentOutsideIdPath'
    | 'choiceOutsideOptions';
}

export type DesignDocumentInput = z.input<typeof designDocumentSchema>;

export const DesignDocumentContent = designDocumentSchema.omit({
  id: true,
  implementedAt: true,
});
export type DesignDocumentContent = z.infer<typeof DesignDocumentContent>;

export function implementedAtOf(
  design: DesignDocumentContent,
  before: DesignDocument | null,
  clock: Clock,
): string | null {
  if (!design.implemented) return null;
  return before?.implemented ? before.implementedAt : clock.now();
}

export type DesignedDomainModuleInput = z.input<typeof DesignedDomainModule>;
export type DesignedBuildingBlockInput = z.input<typeof DesignedBuildingBlock>;
export type DesignedBehaviorInput = z.input<typeof DesignedBehavior>;
export type DesignedActorInput = z.input<typeof DesignedActor>;
export type DesignedManualProcessInput = z.input<typeof DesignedManualProcess>;
export type DesignedRelationInput = z.input<typeof DesignedRelation>;
export type DesignedRelationKeyInput = z.input<typeof DesignedRelationKey>;
export type DesignedRuleInput = z.input<typeof DesignedRule>;
export type DesignedProblemInput = z.input<typeof DesignedProblem>;
export type DesignedDecisionInput = z.input<typeof DesignedDecision>;
export type DesignedScenarioInput = z.input<typeof DesignedScenario>;
type ChangeSet<
  Item extends z.ZodType,
  Key extends z.ZodType = never,
> = z.ZodPrefault<
  z.ZodObject<
    [Key] extends [never]
      ? {
          added: z.ZodDefault<z.ZodArray<Item>>;
          removed: z.ZodDefault<z.ZodArray<Item>>;
        }
      : {
          added: z.ZodDefault<z.ZodArray<Item>>;
          removed: z.ZodDefault<z.ZodArray<Key>>;
          modified: z.ZodDefault<z.ZodArray<Item>>;
        },
    z.core.$strict
  >
>;

function changeSet<Item extends z.ZodType>(item: Item): ChangeSet<Item>;
function changeSet<Item extends z.ZodType, Key extends z.ZodType>(
  item: Item,
  key: Key,
): ChangeSet<Item, Key>;
function changeSet(item: z.ZodType, key?: z.ZodType) {
  if (key === undefined) {
    return z
      .strictObject({
        added: z.array(item).default([]),
        removed: z.array(item).default([]),
      })
      .prefault({});
  }
  return z
    .strictObject({
      added: z.array(item).default([]),
      removed: z.array(key).default([]),
      modified: z.array(item).default([]),
    })
    .prefault({});
}

function changesMissingFrom(
  systemModel: SystemModel | undefined,
  document: DesignChanges,
): DesignDocViolation[] {
  const reason =
    systemModel === undefined ? 'changedInGreenField' : 'unknownElement';
  return [...partsMissingFrom(document, systemModel, '')].map((path) => ({
    path,
    reason,
  }));
}

function* partsMissingFrom(
  designed: object,
  scanned: object | undefined,
  path: string,
): Generator<string> {
  for (const [name, part] of Object.entries(designed)) {
    if (!isChangeSet(part)) continue;
    const counterpart: unknown =
      scanned === undefined ? undefined : Reflect.get(scanned, name);
    yield* changesMissingFromPart(
      part,
      Array.isArray(counterpart) ? counterpart : [],
      path === '' ? name : `${path}.${name}`,
    );
  }
}

function* changesMissingFromPart(
  changes: ChangeSetValue,
  scanned: unknown[],
  path: string,
): Generator<string> {
  const known = new Map(scanned.map((item) => [keyOf(item), item]));
  for (const item of changes.added) {
    if (isObject(item)) {
      yield* partsMissingFrom(item, undefined, `${path}.added[${keyOf(item)}]`);
    }
  }
  for (const key of changes.removed.map(keyOf)) {
    if (!known.has(key)) yield `${path}.removed[${key}]`;
  }
  for (const item of changes.modified ?? []) {
    const key = keyOf(item);
    const found = known.get(key);
    if (found === undefined) {
      yield `${path}.modified[${key}]`;
    } else if (isObject(item)) {
      yield* partsMissingFrom(
        item,
        isObject(found) ? found : undefined,
        `${path}.modified[${key}]`,
      );
    }
  }
}

interface ChangeSetValue {
  added: unknown[];
  removed: unknown[];
  modified?: unknown[];
}

function isChangeSet(value: unknown): value is ChangeSetValue {
  return (
    isObject(value) &&
    'added' in value &&
    Array.isArray(value.added) &&
    'removed' in value &&
    Array.isArray(value.removed)
  );
}

function isObject(value: unknown): value is object {
  return typeof value === 'object' && value !== null;
}

function rulesOfEveryDesign(
  document: DesignChanges,
  systemModel?: SystemModel,
): DesignDocViolation[] {
  return [
    ...changesMissingFrom(systemModel, document),
    ...uncontainedElements(document),
    ...unchangedFieldsInAddedItems(document),
    ...ungovernedRules(document),
    ...unknownRelationEnds(document, systemModel),
    ...containmentsOutsideIdPaths(document),
    ...choicesOutsideOptions(document, systemModel),
  ];
}

const ELEMENT_COLLECTIONS = ['modules', 'buildingBlocks', 'behaviors'] as const;

const DESIGNED_LISTS = [
  'problems',
  'decisions',
  ...ELEMENT_COLLECTIONS,
  'rules',
  'scenarios',
  'actors',
  'manualProcesses',
] as const;

const SCANNED_ONLY_LISTS = [
  'systems',
  'deployableUnits',
  'libraries',
  'layers',
  'deploymentContainers',
] as const;

const CONTAINMENT_KINDS: ReadonlySet<string> = new Set([
  ModuleContainsModuleRelation.shape.kind.value,
  ModuleContainsBlockRelation.shape.kind.value,
  ExposesRelation.shape.kind.value,
]);

function uncontainedElements(document: DesignChanges): DesignDocViolation[] {
  const contained = new Set<string>(
    document.relations.added.flatMap((relation) => {
      const to = targetOf(relation);
      return CONTAINMENT_KINDS.has(relation.kind) && to !== undefined
        ? [to]
        : [];
    }),
  );
  return ELEMENT_COLLECTIONS.flatMap((collection) =>
    document[collection].added
      .filter(({ id }) => parentOf(id) !== null && !contained.has(id))
      .map(({ id }) => ({
        path: `${collection}.added[${id}]`,
        reason: 'uncontained' as const,
      })),
  );
}

function unknownRelationEnds(
  document: DesignChanges,
  systemModel: SystemModel | undefined,
): DesignDocViolation[] {
  const known = new Set<string>();
  for (const list of [...DESIGNED_LISTS, ...SCANNED_ONLY_LISTS]) {
    for (const { id } of systemModel?.[list] ?? []) known.add(id);
  }
  for (const list of DESIGNED_LISTS) {
    for (const { id } of document[list].added) known.add(id);
  }
  const isUnknown = (id: string | undefined) =>
    id !== undefined && !known.has(id) && !id.startsWith('primitive|');
  return (['added', 'modified'] as const).flatMap((kind) =>
    document.relations[kind].flatMap((relation) =>
      (
        [
          ['from', relation.from],
          ['to', targetOf(relation)],
        ] as const
      )
        .filter(([, id]) => isUnknown(id))
        .map(([end]) => ({
          path: `relations.${kind}[${relationKeyOf(relation)}].${end}`,
          reason: 'unknownRelationEnd' as const,
        })),
    ),
  );
}

const targetOf = (relation: DesignedRelation): string | undefined => {
  if (!DesignDocField.is(relation.to)) return relation.to;
  return relation.to.changed ? relation.to.value : undefined;
};

function containmentsOutsideIdPaths(
  document: DesignChanges,
): DesignDocViolation[] {
  return document.relations.added
    .filter((relation) => {
      if (
        relation.kind === 'module_contains_module' ||
        relation.kind === 'module_contains_block'
      )
        return parentOf(relation.to) !== relation.from;
      if (
        relation.kind === 'scenario_illustrates_rule' ||
        relation.kind === 'scenario_illustrates_manual_process'
      )
        return parentOf(relation.from) !== relation.to;
      return false;
    })
    .map((relation) => ({
      path: `relations.added[${relationKeyOf(relation)}]`,
      reason: 'containmentOutsideIdPath' as const,
    }));
}

const parentOf = (id: ElementId): ElementId | null =>
  ElementId.match<ElementId | null>(id, {
    system: () => null,
    problem: () => null,
    decision: () => null,
    module: (module) => ModuleId.parentOf(module),
    buildingBlock: (block) => ModuleId.containing(block),
    behavior: (behavior) => BuildingBlockId.containing(behavior),
    rule: (rule) => ModuleId.parse(`module|${parentPathOf(rule)}`),
    scenario: (scenario) => ScenarioId.illustrated(scenario),
    actor: () => null,
    manualProcess: () => null,
    deployableUnit: () => null,
    library: () => null,
    layer: () => null,
    deploymentContainer: () => null,
  });

const parentPathOf = (id: string): string =>
  id
    .slice(id.indexOf('|') + 1)
    .split('.')
    .slice(0, -1)
    .join('.');

function choicesOutsideOptions(
  document: DesignChanges,
  systemModel: SystemModel | undefined,
): DesignDocViolation[] {
  const scanned = new Map(
    (systemModel?.decisions ?? []).map((decision) => [decision.id, decision]),
  );
  return (['added', 'modified'] as const).flatMap((change) =>
    document.decisions[change]
      .filter(({ id, options, choice }) => {
        const offered = options.changed
          ? options.value
          : scanned.get(id)?.options;
        const chosen = choice.changed ? choice.value : scanned.get(id)?.choice;
        return (
          offered !== undefined &&
          chosen !== undefined &&
          !offered.some(({ name }) => name === chosen.option)
        );
      })
      .map(({ id }) => ({
        path: `decisions.${change}[${id}].choice`,
        reason: 'choiceOutsideOptions' as const,
      })),
  );
}

function ungovernedRules(document: DesignChanges): DesignDocViolation[] {
  const governed = new Set<string>(
    document.relations.added.flatMap((relation) =>
      relation.kind === 'behavior_governs_rule' ||
      relation.kind === 'process_governs_rule'
        ? [relation.to]
        : [],
    ),
  );
  return document.rules.added
    .filter(({ id }) => !governed.has(id))
    .map(({ id }) => ({
      path: `rules.added[${id}]`,
      reason: 'ungovernedRule' as const,
    }));
}

const OPTIONAL_FIELD = /\.diagram$|^rules\..*\.rationale$/;

function unchangedFieldsInAddedItems(
  document: DesignChanges,
): DesignDocViolation[] {
  return [...fieldsOf(document, '')]
    .filter(
      ([path, field]) =>
        !field.changed && isInAddedItem(path) && !isOptionalField(path),
    )
    .map(([path]) => ({ path, reason: 'unchangedFieldInAddedItem' }));
}

function isOptionalField(path: string): boolean {
  return OPTIONAL_FIELD.test(path);
}

const MERMAID_FENCE = /^ {0,3}(?:`{3,}|~{3,})[^\n]*\bmermaid\b/mu;

function diagramsInDefinitions(document: DesignChanges): DesignDocViolation[] {
  const collections = {
    modules: document.modules,
    buildingBlocks: document.buildingBlocks,
    behaviors: document.behaviors,
  };
  return Object.entries(collections).flatMap(([name, changes]) =>
    (['added', 'modified'] as const).flatMap((kind) =>
      changes[kind]
        .filter(
          ({ definition }) =>
            definition.changed && MERMAID_FENCE.test(definition.value),
        )
        .map(({ id }) => ({
          path: `${name}.${kind}[${id}].definition`,
          reason: 'diagramInDefinition' as const,
        })),
    ),
  );
}

function humanAuthoredFieldsNotKept(
  document: DesignChanges,
  before: DesignChanges | undefined,
): DesignDocViolation[] {
  const kept = new Map(
    before === undefined
      ? []
      : [...fieldsOf(before, '')].filter(([, field]) => isHumanAuthored(field)),
  );
  return [...fieldsOf(document, '')]
    .filter(
      ([path, field]) =>
        isHumanAuthored(field) && !sameValue(field, kept.get(path)),
    )
    .map(([path]) => ({ path, reason: 'humanAuthor' }));
}

function isHumanAuthored(
  field: DesignDocField<unknown>,
): field is ChangedDesignDocField<unknown> {
  return field.changed && field.author === 'human';
}

function sameValue(
  field: ChangedDesignDocField<unknown>,
  stored: DesignDocField<unknown> | undefined,
): boolean {
  return stored?.changed === true && deepEqual(field.value, stored.value);
}

function deepEqual(left: unknown, right: unknown): boolean {
  if (Object.is(left, right)) return true;
  if (!isObject(left) || !isObject(right)) return false;
  if (Array.isArray(left) !== Array.isArray(right)) return false;
  const keys = Object.keys(left);
  return (
    keys.length === Object.keys(right).length &&
    keys.every((key) =>
      deepEqual(Reflect.get(left, key), Reflect.get(right, key)),
    )
  );
}

function isInAddedItem(path: string): boolean {
  return /(?:^|\.)added\[/.test(path);
}

function* fieldsOf(
  node: unknown,
  path: string,
): Generator<[string, DesignDocField<unknown>]> {
  if (DesignDocField.is(node)) {
    yield [path, node];
  } else if (Array.isArray(node)) {
    for (const item of node) yield* fieldsOf(item, `${path}[${keyOf(item)}]`);
  } else if (typeof node === 'object' && node !== null) {
    for (const [name, child] of Object.entries(node)) {
      yield* fieldsOf(child, path === '' ? name : `${path}.${name}`);
    }
  }
}

function keyOf(item: unknown): string {
  if (typeof item !== 'object' || item === null) return String(item);
  if ('id' in item && typeof item.id === 'string') return item.id;
  if (isRelationKey(item)) return relationKeyOf(item);
  if ('name' in item && typeof item.name === 'string') return item.name;
  return JSON.stringify(item);
}

function isRelationKey(item: object): item is RelationKey {
  return (
    'kind' in item &&
    typeof item.kind === 'string' &&
    'from' in item &&
    typeof item.from === 'string'
  );
}
