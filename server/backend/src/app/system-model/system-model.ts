import { z } from 'zod';
import {
  ActorId,
  ArtifactName,
  BehaviorId,
  BuildingBlockId,
  DeployableUnitId,
  DeploymentContainerId,
  ElementName,
  LayerId,
  LibraryId,
  ManualProcessId,
  ModuleId,
  RuleId,
  ScenarioId,
} from '#backend/app/element-id';
import { SystemModelId } from './system-model-id';

/*
 * What every element and every relation of the model is built from. The
 * elements follow, each kind with the vocabulary it alone uses, then what
 * types a slot, then the relations, then the model that holds them all.
 */

export const SourceLocation = z
  .strictObject({
    path: z.string(),
    startLine: z
      .int()
      .min(1)
      .nullable()
      .default(null)
      .describe(
        'The first line of the element, counting from 1; null when unknown.',
      ),
    endLine: z
      .int()
      .min(1)
      .nullable()
      .default(null)
      .describe(
        'The last line of the element, counting from 1; null when unknown.',
      ),
  })
  .describe(
    'Where an element was found: a file by its path from the repository root, and the lines it spans in it, each when known.',
  );
export type SourceLocation = z.infer<typeof SourceLocation>;

/**
 * What every element of the model carries: its id, its name, an optional
 * definition and where it was found. Each kind of element narrows the id
 * and adds what is its own.
 */
const ScannedElement = z.strictObject({
  id: z.string(),
  name: ElementName,
  definition: z.string().nullable().default(null),
  source: SourceLocation,
});

/** A rule and a scenario carry a description, no definition. */
const ScannedGherkinElement = ScannedElement.omit({ definition: true }).extend({
  description: z.string().nullable().default(null),
});

/**
 * What every relation of the model carries: its kind and its two ends. Each
 * kind of relation fixes the kind, narrows the ends and adds its edge data.
 * The relations between elements are one list for all of them: an element
 * carries only what is its own, and a relation carries what the diagram
 * puts on its edge — a name, a cardinality, an order. Containment is in the
 * id too (`building_block|sales.orders.Order` is in `module|sales.orders`)
 * and is written as a relation as well, so the list is complete.
 */
const ScannedRelation = z.strictObject({
  kind: z.string(),
  from: z.string(),
  to: z.string(),
});

/** What a behavior's output is named: the code gives a return value no name of its own. */
export const OUTPUT_NAME = 'result';

/* The elements, in the order the model lists them. */

export const ScannedDomainModule = ScannedElement.extend({
  id: ModuleId,
}).describe(
  "A module: a package or namespace of the code that groups building blocks and other modules; 'module_contains_module' relations name the modules in it, 'module_contains_block' relations the blocks.",
);
export type ScannedDomainModule = z.infer<typeof ScannedDomainModule>;

export const BuildingBlockKind = z
  .enum([
    'aggregate',
    'entity',
    'value_object',
    'domain_service',
    'application_service',
    'repository',
    'factory',
    'gateway',
    'provider',
    'publisher',
    'in_adapter',
    'out_adapter',
    'technical_service',
    'command',
    'event',
    'query',
    'dto',
  ])
  .describe(
    "What a building block is. The domain's values: 'aggregate', 'entity', 'value_object', and the messages 'command', 'event', 'query'. A 'dto' is a data transfer object: it carries data between processes or layers and has no behaviour of its own. The parts that do the work: 'domain_service', 'application_service', 'repository', 'factory', the outgoing ports 'gateway' (reaches a module or an external system), 'provider' (supplies data or capabilities to the domain) and 'publisher' (publishes events to other parts or external consumers), 'in_adapter' (drives the system from outside), 'out_adapter' (the system drives something outside through it), 'technical_service'.",
  );
export type BuildingBlockKind = z.infer<typeof BuildingBlockKind>;

/** What a building block of each kind is there for: to be data, or to do work. A block of either purpose may hold data, its state; a worker it holds gives no relation. */
export const BUILDING_BLOCK_PURPOSES = {
  aggregate: 'data',
  entity: 'data',
  value_object: 'data',
  command: 'data',
  event: 'data',
  query: 'data',
  dto: 'data',
  domain_service: 'work',
  application_service: 'work',
  repository: 'work',
  factory: 'work',
  gateway: 'work',
  provider: 'work',
  publisher: 'work',
  in_adapter: 'work',
  out_adapter: 'work',
  technical_service: 'work',
} as const satisfies Record<BuildingBlockKind, 'data' | 'work'>;

export const ScannedBuildingBlock = ScannedElement.extend({
  id: BuildingBlockId,
  type: BuildingBlockKind,
}).describe(
  'A building block: a class, interface, struct or enum of the code that an annotation names as one of the kinds; its state and the behaviors it exposes are relations.',
);
export type ScannedBuildingBlock = z.infer<typeof ScannedBuildingBlock>;

export const ScannedBehavior = ScannedElement.extend({
  id: BehaviorId,
}).describe(
  "A behavior: a public method of a building block, named by the block's id path and its own name; each overload of a method is a behavior of its own, named by its behavior annotation when it has one, else by its name followed by the simple names of its parameter types, e.g. 'ConfirmPrices(Offer, PriceChangesPolicy)'; a name two behaviors of a block still share is numbered. Its inputs, output, the behaviors it invokes ('behavior_invokes_behavior') and the rules it governs ('behavior_governs_rule') are relations.",
);
export type ScannedBehavior = z.infer<typeof ScannedBehavior>;

export const RuleKind = z
  .enum([
    'validation',
    'state_change',
    'post',
    'computation',
    'coordination',
    'configuration',
  ])
  .describe(
    "What a rule does: 'validation' accepts or rejects input before anything changes; 'state_change' says how state moves from one value to the next; 'post' must hold, or happen, after a behavior completes; 'computation' derives a value from others; 'coordination' orders or ties together work across behaviors or building blocks; 'configuration' is set by a setting rather than fixed in code.",
  );
export type RuleKind = z.infer<typeof RuleKind>;

export const ScannedRule = ScannedGherkinElement.extend({
  id: RuleId,
  kind: RuleKind,
}).describe(
  "A rule: a field of a spec that declares one, with its kind; behaviors ('behavior_governs_rule') and manual processes ('process_governs_rule') govern it, scenarios illustrate it ('scenario_illustrates_rule').",
);
export type ScannedRule = z.infer<typeof ScannedRule>;

export const ScenarioStepKind = z
  .enum(['given', 'when', 'then'])
  .describe(
    "Which part of a scenario a step is: 'given' sets the starting state, 'when' is the action, 'then' the outcome.",
  );
export type ScenarioStepKind = z.infer<typeof ScenarioStepKind>;

export const ScenarioStep = z
  .strictObject({ kind: ScenarioStepKind, text: z.string() })
  .describe('One step of a scenario: its kind and what it says.');
export type ScenarioStep = z.infer<typeof ScenarioStep>;

export const ScenarioSteps = z
  .array(ScenarioStep)
  .min(1)
  .describe(
    'The steps in reading order; each kind may repeat or be left out, but there is at least one step. Consecutive steps of one kind read as "And".',
  );

export const ScenarioExamples = z
  .strictObject({
    header: z
      .array(z.string())
      .min(1)
      .describe('The names of the values, one for each column.'),
    rows: z
      .array(z.array(z.string()))
      .min(1)
      .describe(
        'The values of one run of the scenario each, in the order of the header; every row is as long as the header.',
      ),
  })
  .describe(
    'The table of examples a scenario runs with: the scenario runs once for each row, and a step names a value by its column as `<name>`.',
  );
export type ScenarioExamples = z.infer<typeof ScenarioExamples>;

export const ScannedScenario = ScannedGherkinElement.extend({
  id: ScenarioId,
  steps: ScenarioSteps,
  examples: ScenarioExamples.nullable()
    .default(null)
    .describe('The examples the scenario runs with; null when it runs once.'),
}).describe(
  "A scenario: a test of a spec that illustrates a rule ('scenario_illustrates_rule') or a manual process ('scenario_illustrates_manual_process'), its steps as the test states them.",
);
export type ScannedScenario = z.infer<typeof ScannedScenario>;

export const ScannedActor = ScannedElement.extend({ id: ActorId }).describe(
  "A person or role outside the code who drives the system: a field of a spec that declares one; 'actor_invokes_behavior' relations name the behaviors they invoke.",
);
export type ScannedActor = z.infer<typeof ScannedActor>;

export const ScannedManualProcess = ScannedElement.extend({
  id: ManualProcessId,
}).describe(
  "Work actors do that is not automated: a field of a spec that declares one. It invokes behaviors ('manual_process_invokes_behavior') and follows rules ('process_governs_rule'); its scenarios illustrate it ('scenario_illustrates_manual_process').",
);
export type ScannedManualProcess = z.infer<typeof ScannedManualProcess>;

export const ScannedDeployableUnit = ScannedElement.extend({
  id: DeployableUnitId,
  name: ArtifactName,
}).describe(
  "Something built and shipped as one piece: a build artifact marked as a deployable unit by its annotation, executable or not. Named by the annotation, else as the build names the artifact. Its 'unit_contains_module' relations name the modules of the blocks in it and in every artifact it depends on, with their parent modules; it may hold none.",
);
export type ScannedDeployableUnit = z.infer<typeof ScannedDeployableUnit>;

export const ScannedLibrary = ScannedElement.extend({
  id: LibraryId,
  name: ArtifactName,
}).describe(
  "A reusable package of building blocks: a build artifact marked as a library by its annotation, executable or not. Named by the annotation, else as the build names the artifact. Its 'library_contains_block' relations name the blocks declared in it, at least one.",
);
export type ScannedLibrary = z.infer<typeof ScannedLibrary>;

export const ScannedLayer = ScannedElement.extend({ id: LayerId }).describe(
  "A horizontal slice of the code (domain, application, infrastructure, …): named by a layer annotation on a type, on a type for its namespace or on a build artifact, one layer per name, found at the first annotation that names it; its 'layer_contains_block' relations name the blocks in it, each block in at most one layer, and a layer with no block is not written.",
);
export type ScannedLayer = z.infer<typeof ScannedLayer>;

export const ScannedDeploymentContainer = ScannedElement.extend({
  id: DeploymentContainerId,
}).describe(
  "Where deployable units run: a cluster, a server, a serverless platform; 'container_contains_unit' relations name the units on it; found in the infrastructure-as-code file that declares it.",
);
export type ScannedDeploymentContainer = z.infer<
  typeof ScannedDeploymentContainer
>;

/* What types a slot — a piece of state, an input, an output — and how many values it holds. */

const PRIMITIVE_KIND = 'primitive';

/** The model's built-in types, the part after `primitive|`. */
export const PrimitiveName = z.enum([
  'string',
  'integer',
  'decimal',
  'boolean',
  'date',
  'datetime',
  'duration',
  'uuid',
]);
export type PrimitiveName = z.infer<typeof PrimitiveName>;

export const PrimitiveId = z
  .templateLiteral([`${PRIMITIVE_KIND}|`, PrimitiveName])
  .describe(
    `A built-in building block's id: '${PRIMITIVE_KIND}|', then one of ${PrimitiveName.options.join(', ')}, e.g. '${PRIMITIVE_KIND}|uuid'.`,
  )
  .brand<'PrimitiveId'>();
export type PrimitiveId = z.infer<typeof PrimitiveId>;

export const TypeId = z
  .union([BuildingBlockId, PrimitiveId])
  .describe(
    "What a slot (a piece of state, an input, an output) is typed by: a building block's id or a primitive's, never a wrapper. A collection is said by the relation's cardinality, never by the type.",
  );
export type TypeId = z.infer<typeof TypeId>;

export const Cardinality = z
  .enum(['0..1', '1', '*'])
  .describe(
    "How many values the slot holds: '1' exactly one, '0..1' one or none, '*' any number. A collection is '*' whether or not it may be empty: the code does not say.",
  );
export type Cardinality = z.infer<typeof Cardinality>;

/**
 * A named slot: a relation its holder may have several of to one type, so
 * it is one of a kind by its holder and `name`, never by `to`, and holds
 * `cardinality` of what it points at. A design may then change what it
 * points at, and how many, in place.
 */
const NamedSlotRelation = ScannedRelation.extend({
  name: ElementName,
  cardinality: Cardinality,
});

/* The relations, one schema a kind, then their union. */

export const ModuleContainsModuleRelation = ScannedRelation.extend({
  kind: z.literal('module_contains_module'),
  from: ModuleId,
  to: ModuleId,
}).describe(
  "A module holds a module, `to`'s id path being `from`'s path and its own name.",
);

export const ModuleContainsBlockRelation = ScannedRelation.extend({
  kind: z.literal('module_contains_block'),
  from: ModuleId,
  to: BuildingBlockId,
}).describe(
  "A module declares a building block, `to`'s id path being `from`'s path and its own name.",
);

export const UnitContainsModuleRelation = ScannedRelation.extend({
  kind: z.literal('unit_contains_module'),
  from: DeployableUnitId,
  to: ModuleId,
}).describe('A deployable unit ships a module: the module is built into it.');

export const LibraryContainsBlockRelation = ScannedRelation.extend({
  kind: z.literal('library_contains_block'),
  from: LibraryId,
  to: BuildingBlockId,
}).describe(
  'A library provides a building block: the block is packaged in it.',
);

export const LayerContainsBlockRelation = ScannedRelation.extend({
  kind: z.literal('layer_contains_block'),
  from: LayerId,
  to: BuildingBlockId,
}).describe(
  'A layer places a building block: the block is in that slice of the code.',
);

export const ExtendsRelation = ScannedRelation.extend({
  kind: z.literal('extends'),
  from: BuildingBlockId,
  to: BuildingBlockId,
}).describe('A building block extends or implements another.');

export const HasStateRelation = NamedSlotRelation.extend({
  kind: z.literal('has_state'),
  from: BuildingBlockId,
  to: TypeId,
  sourceOfTruth: z
    .boolean()
    .default(true)
    .describe(
      'Whether the block owns this data: `false` when the code marks the member, or the whole block, as a copy of data another place is the source of truth for.',
    ),
}).describe(
  'A piece of state of a building block, whatever its kind: data it holds in a member of its own, a field, a property or a constructor parameter it keeps, of any visibility, static or not, named `name`, typed by `to` (a primitive, or a data block: an aggregate, an entity, a value object, a DTO, a command, an event or a query), holding `cardinality` values. One relation per member: a property and the field or parameter it exposes are one member, named after the property. A member typed by a block that does the work gives no relation.',
);

export const ExposesRelation = ScannedRelation.extend({
  kind: z.literal('exposes'),
  from: BuildingBlockId,
  to: BehaviorId,
}).describe(
  "A building block exposes a behavior; the behavior's id path is the block's path and its own name.",
);

export const HasInputRelation = NamedSlotRelation.extend({
  kind: z.literal('has_input'),
  from: BehaviorId,
  to: TypeId,
  position: z
    .int()
    .min(1)
    .describe(
      'Where the parameter stands in the signature, counting from 1; the parameters of a behavior read in this order.',
    ),
}).describe(
  'A parameter of a behavior: named `name`, typed by `to`, holding `cardinality` values, the `position`th of its signature.',
);

export const HasOutputRelation = NamedSlotRelation.extend({
  kind: z.literal('has_output'),
  from: BehaviorId,
  to: TypeId,
  name: z
    .literal(OUTPUT_NAME)
    .describe(
      "Always 'result': a return value has no name of its own, and the slot is known by it so its type may change in place.",
    ),
}).describe(
  "What a behavior gives back: the slot named 'result', typed by `to`, holding `cardinality` values; a behavior has at most one.",
);

export const BehaviorInvokesBehaviorRelation = ScannedRelation.extend({
  kind: z.literal('behavior_invokes_behavior'),
  from: BehaviorId,
  to: BehaviorId,
  order: z
    .int()
    .min(1)
    .describe(
      'The position of the call within the calling behavior, counting from 1; a behavior called twice keeps its first.',
    ),
}).describe(
  'A behavior calls another behavior, as its `order`th call; a behavior never calls itself.',
);

export const ManualProcessInvokesBehaviorRelation = ScannedRelation.extend({
  kind: z.literal('manual_process_invokes_behavior'),
  from: ManualProcessId,
  to: BehaviorId,
}).describe(
  'A manual process invokes a behavior: a step of one of its scenarios runs it. One relation for each pair, however many steps run it.',
);

export const ActorInvokesBehaviorRelation = ScannedRelation.extend({
  kind: z.literal('actor_invokes_behavior'),
  from: ActorId,
  to: BehaviorId,
}).describe(
  'An actor invokes a behavior: a step of a scenario of a manual process has the actor run it. One relation for each pair.',
);

export const BehaviorGovernsRuleRelation = ScannedRelation.extend({
  kind: z.literal('behavior_governs_rule'),
  from: BehaviorId,
  to: RuleId,
}).describe(
  "A behavior enforces or follows a rule: the behavior the `When` steps of the rule's scenarios invoke.",
);

export const ProcessGovernsRuleRelation = ScannedRelation.extend({
  kind: z.literal('process_governs_rule'),
  from: ManualProcessId,
  to: RuleId,
}).describe(
  'A manual process follows a rule: one the actor keeps by hand, which no behavior enforces for them.',
);

export const ScenarioIllustratesRuleRelation = ScannedRelation.extend({
  kind: z.literal('scenario_illustrates_rule'),
  from: ScenarioId,
  to: RuleId,
}).describe(
  "A scenario is an example of a rule; the scenario's id path is the rule's path and its own name.",
);

export const ScenarioIllustratesManualProcessRelation = ScannedRelation.extend({
  kind: z.literal('scenario_illustrates_manual_process'),
  from: ScenarioId,
  to: ManualProcessId,
}).describe(
  "A scenario is an example of a manual process; the scenario's id path is the process's name and its own name.",
);

export const ContainerContainsUnitRelation = ScannedRelation.extend({
  kind: z.literal('container_contains_unit'),
  from: DeploymentContainerId,
  to: DeployableUnitId,
}).describe('A deployment container runs a deployable unit.');

export const Relation = z.discriminatedUnion('kind', [
  ModuleContainsModuleRelation,
  ModuleContainsBlockRelation,
  UnitContainsModuleRelation,
  LibraryContainsBlockRelation,
  LayerContainsBlockRelation,
  ExtendsRelation,
  HasStateRelation,
  ExposesRelation,
  HasInputRelation,
  HasOutputRelation,
  BehaviorInvokesBehaviorRelation,
  ManualProcessInvokesBehaviorRelation,
  ActorInvokesBehaviorRelation,
  BehaviorGovernsRuleRelation,
  ProcessGovernsRuleRelation,
  ScenarioIllustratesRuleRelation,
  ScenarioIllustratesManualProcessRelation,
  ContainerContainsUnitRelation,
]);
export type Relation = z.infer<typeof Relation>;

export const SystemModel = z
  .strictObject({
    id: SystemModelId,
    name: z.string(),
    scanned_at: z.string(),
    commit: z
      .string()
      .regex(/^[0-9a-f]{4,40}$/)
      .nullable()
      .default(null)
      .describe(
        'Short hash of the commit scanned; null when the repository has none.',
      ),
    modules: z.array(ScannedDomainModule).default([]),
    buildingBlocks: z.array(ScannedBuildingBlock).default([]),
    behaviors: z.array(ScannedBehavior).default([]),
    rules: z.array(ScannedRule).default([]),
    scenarios: z.array(ScannedScenario).default([]),
    actors: z.array(ScannedActor).default([]),
    manualProcesses: z.array(ScannedManualProcess).default([]),
    deployableUnits: z.array(ScannedDeployableUnit).default([]),
    libraries: z.array(ScannedLibrary).default([]),
    layers: z.array(ScannedLayer).default([]),
    deploymentContainers: z.array(ScannedDeploymentContainer).default([]),
    relations: z.array(Relation).default([]),
  })
  .describe(
    'The implemented model as one scan found it: graph/system-models/YYYY-MM-DD_HH-MM_<commit>.json, the scan minute in UTC. Every scan is kept, except that one in the same minute on the same commit replaces the one before; the highest id is the newest.',
  );
export type SystemModel = z.infer<typeof SystemModel>;
