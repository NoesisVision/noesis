import { z } from 'zod';

const NAME = String.raw`[^.|\s](?:[^.|]*[^.|\s])?`;

const idPattern = (kind: string, minContainers: number) =>
  new RegExp(`^${kind}\\|(?:${NAME}\\.){${minContainers},}${NAME}$`);

const topLevelIdPattern = (kind: string) => new RegExp(`^${kind}\\|${NAME}$`);

export const ElementName = z
  .string()
  .regex(new RegExp(`^${NAME}$`))
  .describe(
    "The name of a single element: never empty, never padded with whitespace, and never containing the separators '.' and '|'.",
  );
export type ElementName = z.infer<typeof ElementName>;

export const ElementKind = z.enum([
  'system',
  'problem',
  'decision',
  'module',
  'building_block',
  'behavior',
  'rule',
  'scenario',
  'actor',
  'manual_process',
  'deployable_unit',
  'library',
  'layer',
  'deployment_container',
]);
export type ElementKind = z.infer<typeof ElementKind>;

const MODULE_KIND = ElementKind.enum.module;
const moduleIdSchema = z
  .string()
  .regex(idPattern(MODULE_KIND, 0), 'Invalid ModuleId')
  .describe(
    "A module's id: 'module|{L1Name}', 'module|{L1Name}.{L2Name}', … to any depth, because modules nest.",
  )
  .brand<'ModuleId'>();

export const ModuleId = Object.assign(moduleIdSchema, {
  root: (name: string) =>
    moduleIdSchema.parse(`${MODULE_KIND}|${ElementName.parse(name)}`),
  within: (parent: ModuleId, name: string) =>
    moduleIdSchema.parse(`${MODULE_KIND}|${childPath(parent, name)}`),
  containing: (id: BuildingBlockId | BehaviorId) => {
    const block = ElementId.isBehavior(id)
      ? BuildingBlockId.containing(id)
      : id;
    return moduleIdSchema.parse(`${MODULE_KIND}|${parentPathOf(block)}`);
  },
  parentOf: (id: ModuleId) => {
    const parentPath = parentPathOf(id);
    return parentPath === ''
      ? null
      : moduleIdSchema.parse(`${MODULE_KIND}|${parentPath}`);
  },
});

export type ModuleId = z.infer<typeof moduleIdSchema>;

const BUILDING_BLOCK_KIND = ElementKind.enum.building_block;
const buildingBlockIdSchema = z
  .string()
  .regex(idPattern(BUILDING_BLOCK_KIND, 1), 'Invalid BuildingBlockId')
  .describe(
    "A building block's id: 'building_block|', then its module's path, then its name, e.g. 'building_block|sales.orders.Refund'.",
  )
  .brand<'BuildingBlockId'>();
export const BuildingBlockId = Object.assign(buildingBlockIdSchema, {
  within: (parent: ModuleId, name: string) =>
    buildingBlockIdSchema.parse(
      `${BUILDING_BLOCK_KIND}|${childPath(parent, name)}`,
    ),
  containing: (id: BehaviorId) =>
    buildingBlockIdSchema.parse(`${BUILDING_BLOCK_KIND}|${parentPathOf(id)}`),
});
export type BuildingBlockId = z.infer<typeof buildingBlockIdSchema>;

const BEHAVIOR_KIND = ElementKind.enum.behavior;
const behaviorIdSchema = z
  .string()
  .regex(idPattern(BEHAVIOR_KIND, 2), 'Invalid BehaviorId')
  .describe(
    "A behavior's id: 'behavior|', then its building block's path, then its name, e.g. 'behavior|sales.orders.Refund.issue'.",
  )
  .brand<'BehaviorId'>();
export const BehaviorId = Object.assign(behaviorIdSchema, {
  within: (parent: BuildingBlockId, name: string) =>
    behaviorIdSchema.parse(`${BEHAVIOR_KIND}|${childPath(parent, name)}`),
});
export type BehaviorId = z.infer<typeof behaviorIdSchema>;

const RULE_KIND = ElementKind.enum.rule;
const ruleIdSchema = z
  .string()
  .regex(idPattern(RULE_KIND, 1), 'Invalid RuleId')
  .describe(
    "A rule's id: 'rule|', then the path of the module of the behavior that governs it, then its name, e.g. 'rule|sales.orders.Non-empty order'.",
  )
  .brand<'RuleId'>();
export const RuleId = Object.assign(ruleIdSchema, {
  within: (module: ModuleId, name: string) =>
    ruleIdSchema.parse(`${RULE_KIND}|${childPath(module, name)}`),
});
export type RuleId = z.infer<typeof ruleIdSchema>;

const SCENARIO_KIND = ElementKind.enum.scenario;
const scenarioIdSchema = z
  .string()
  .regex(idPattern(SCENARIO_KIND, 1), 'Invalid ScenarioId')
  .describe(
    "A scenario's id: 'scenario|', then the path of what it illustrates, then its name. A scenario of a rule is under the rule's path, e.g. 'scenario|sales.orders.Non-empty order.An order without lines is refused'; a scenario of a manual process is under the process's name, e.g. 'scenario|Refund a returned order.A paid order is refunded'.",
  )
  .brand<'ScenarioId'>();
export const ScenarioId = Object.assign(scenarioIdSchema, {
  within: (illustrated: RuleId | ManualProcessId, name: string) =>
    scenarioIdSchema.parse(`${SCENARIO_KIND}|${childPath(illustrated, name)}`),
  illustrated: (id: ScenarioId): RuleId | ManualProcessId => {
    const parentPath = parentPathOf(id);
    return parentPath.includes('.')
      ? RuleId.parse(`${RULE_KIND}|${parentPath}`)
      : ManualProcessId.parse(`${MANUAL_PROCESS_KIND}|${parentPath}`);
  },
});
export type ScenarioId = z.infer<typeof scenarioIdSchema>;

const ACTOR_KIND = ElementKind.enum.actor;
const actorIdSchema = z
  .string()
  .regex(topLevelIdPattern(ACTOR_KIND), 'Invalid ActorId')
  .describe(
    "An actor's id: 'actor|', then its name, e.g. 'actor|Support agent'; actors belong to no module.",
  )
  .brand<'ActorId'>();
export const ActorId = Object.assign(actorIdSchema, {
  of: (name: string) =>
    actorIdSchema.parse(`${ACTOR_KIND}|${ElementName.parse(name)}`),
});
export type ActorId = z.infer<typeof actorIdSchema>;

const MANUAL_PROCESS_KIND = ElementKind.enum.manual_process;
const manualProcessIdSchema = z
  .string()
  .regex(topLevelIdPattern(MANUAL_PROCESS_KIND), 'Invalid ManualProcessId')
  .describe(
    "A manual process's id: 'manual_process|', then its name, e.g. 'manual_process|Refund a returned order'; manual processes belong to no module.",
  )
  .brand<'ManualProcessId'>();
export const ManualProcessId = Object.assign(manualProcessIdSchema, {
  of: (name: string) =>
    manualProcessIdSchema.parse(
      `${MANUAL_PROCESS_KIND}|${ElementName.parse(name)}`,
    ),
});
export type ManualProcessId = z.infer<typeof manualProcessIdSchema>;

const LAYER_KIND = ElementKind.enum.layer;
const layerIdSchema = z
  .string()
  .regex(topLevelIdPattern(LAYER_KIND), 'Invalid LayerId')
  .describe(
    "A layer's id: 'layer|', then its name, e.g. 'layer|domain'; layers belong to no module.",
  )
  .brand<'LayerId'>();
export const LayerId = Object.assign(layerIdSchema, {
  of: (name: string) =>
    layerIdSchema.parse(`${LAYER_KIND}|${ElementName.parse(name)}`),
});
export type LayerId = z.infer<typeof layerIdSchema>;

const DEPLOYMENT_CONTAINER_KIND = ElementKind.enum.deployment_container;
const deploymentContainerIdSchema = z
  .string()
  .regex(
    topLevelIdPattern(DEPLOYMENT_CONTAINER_KIND),
    'Invalid DeploymentContainerId',
  )
  .describe(
    "A deployment container's id: 'deployment_container|', then its name, e.g. 'deployment_container|Orders cluster'; deployment containers belong to no module.",
  )
  .brand<'DeploymentContainerId'>();
export const DeploymentContainerId = Object.assign(
  deploymentContainerIdSchema,
  {
    of: (name: string) =>
      deploymentContainerIdSchema.parse(
        `${DEPLOYMENT_CONTAINER_KIND}|${ElementName.parse(name)}`,
      ),
  },
);
export type DeploymentContainerId = z.infer<typeof deploymentContainerIdSchema>;

const PROBLEM_KIND = ElementKind.enum.problem;
const problemIdSchema = z
  .string()
  .regex(topLevelIdPattern(PROBLEM_KIND), 'Invalid ProblemId')
  .describe(
    "A problem's id: 'problem|', then its name, e.g. 'problem|Customers wait days for a refund'; problems belong to no module.",
  )
  .brand<'ProblemId'>();
export const ProblemId = Object.assign(problemIdSchema, {
  of: (name: string) =>
    problemIdSchema.parse(`${PROBLEM_KIND}|${ElementName.parse(name)}`),
});
export type ProblemId = z.infer<typeof problemIdSchema>;

const DECISION_KIND = ElementKind.enum.decision;
const decisionIdSchema = z
  .string()
  .regex(topLevelIdPattern(DECISION_KIND), 'Invalid DecisionId')
  .describe(
    "A decision's id: 'decision|', then its name, e.g. 'decision|Refund single lines'; decisions belong to no module.",
  )
  .brand<'DecisionId'>();
export const DecisionId = Object.assign(decisionIdSchema, {
  of: (name: string) =>
    decisionIdSchema.parse(`${DECISION_KIND}|${ElementName.parse(name)}`),
});
export type DecisionId = z.infer<typeof decisionIdSchema>;

const ARTIFACT_NAME = String.raw`[^|\s](?:[^|]*[^|\s])?`;

export const ArtifactName = z
  .string()
  .regex(new RegExp(`^${ARTIFACT_NAME}$`))
  .describe(
    "The name of a system, a deployable unit or a library: a system's is the name of its repository; a unit's or a library's is the one its annotation gives, else the one its build gives, e.g. 'MyCompany.Sales.Api' or 'shop-domain': never empty, never padded with whitespace, never containing '|'; dots are part of the name.",
  );
export type ArtifactName = z.infer<typeof ArtifactName>;

const artifactIdPattern = (kind: string) =>
  new RegExp(`^${kind}\\|${ARTIFACT_NAME}$`);

const SYSTEM_KIND = ElementKind.enum.system;
const systemIdSchema = z
  .string()
  .regex(artifactIdPattern(SYSTEM_KIND), 'Invalid SystemId')
  .describe(
    "A system's id: 'system|', then its name, e.g. 'system|shop'; dots are part of the name.",
  )
  .brand<'SystemId'>();
export const SystemId = Object.assign(systemIdSchema, {
  of: (name: string) =>
    systemIdSchema.parse(`${SYSTEM_KIND}|${ArtifactName.parse(name)}`),
});
export type SystemId = z.infer<typeof systemIdSchema>;

const DEPLOYABLE_UNIT_KIND = ElementKind.enum.deployable_unit;
const deployableUnitIdSchema = z
  .string()
  .regex(artifactIdPattern(DEPLOYABLE_UNIT_KIND), 'Invalid DeployableUnitId')
  .describe(
    "A deployable unit's id: 'deployable_unit|', then its name, e.g. 'deployable_unit|shop-api'; dots are part of the name.",
  )
  .brand<'DeployableUnitId'>();
export const DeployableUnitId = Object.assign(deployableUnitIdSchema, {
  of: (name: string) =>
    deployableUnitIdSchema.parse(
      `${DEPLOYABLE_UNIT_KIND}|${ArtifactName.parse(name)}`,
    ),
});
export type DeployableUnitId = z.infer<typeof deployableUnitIdSchema>;

const LIBRARY_KIND = ElementKind.enum.library;
const libraryIdSchema = z
  .string()
  .regex(artifactIdPattern(LIBRARY_KIND), 'Invalid LibraryId')
  .describe(
    "A library's id: 'library|', then its name, e.g. 'library|MyCompany.Sales.DeepModel'; dots are part of the name.",
  )
  .brand<'LibraryId'>();
export const LibraryId = Object.assign(libraryIdSchema, {
  of: (name: string) =>
    libraryIdSchema.parse(`${LIBRARY_KIND}|${ArtifactName.parse(name)}`),
});
export type LibraryId = z.infer<typeof libraryIdSchema>;

const elementIdSchema = z.union([
  systemIdSchema,
  problemIdSchema,
  decisionIdSchema,
  moduleIdSchema,
  buildingBlockIdSchema,
  behaviorIdSchema,
  ruleIdSchema,
  scenarioIdSchema,
  actorIdSchema,
  manualProcessIdSchema,
  deployableUnitIdSchema,
  libraryIdSchema,
  layerIdSchema,
  deploymentContainerIdSchema,
]);
export const ElementId = Object.assign(elementIdSchema, {
  nameOf: (id: ElementId): string =>
    ElementId.isSystem(id) ||
    ElementId.isDeployableUnit(id) ||
    ElementId.isLibrary(id)
      ? pathOf(id)
      : pathOf(id).split('.').at(-1)!,
  isSystem: (id: ElementId): id is SystemId => id.startsWith(`${SYSTEM_KIND}|`),
  isProblem: (id: ElementId): id is ProblemId =>
    id.startsWith(`${PROBLEM_KIND}|`),
  isDecision: (id: ElementId): id is DecisionId =>
    id.startsWith(`${DECISION_KIND}|`),
  isModule: (id: ElementId): id is ModuleId => id.startsWith(`${MODULE_KIND}|`),
  isBuildingBlock: (id: ElementId): id is BuildingBlockId =>
    id.startsWith(`${BUILDING_BLOCK_KIND}|`),
  isBehavior: (id: ElementId): id is BehaviorId =>
    id.startsWith(`${BEHAVIOR_KIND}|`),
  isRule: (id: ElementId): id is RuleId => id.startsWith(`${RULE_KIND}|`),
  isScenario: (id: ElementId): id is ScenarioId =>
    id.startsWith(`${SCENARIO_KIND}|`),
  isActor: (id: ElementId): id is ActorId => id.startsWith(`${ACTOR_KIND}|`),
  isManualProcess: (id: ElementId): id is ManualProcessId =>
    id.startsWith(`${MANUAL_PROCESS_KIND}|`),
  isDeployableUnit: (id: ElementId): id is DeployableUnitId =>
    id.startsWith(`${DEPLOYABLE_UNIT_KIND}|`),
  isLibrary: (id: ElementId): id is LibraryId =>
    id.startsWith(`${LIBRARY_KIND}|`),
  isLayer: (id: ElementId): id is LayerId => id.startsWith(`${LAYER_KIND}|`),
  isDeploymentContainer: (id: ElementId): id is DeploymentContainerId =>
    id.startsWith(`${DEPLOYMENT_CONTAINER_KIND}|`),
  match: <R>(id: ElementId, on: ElementIdHandlers<R>): R => {
    if (ElementId.isSystem(id)) return on.system(id);
    if (ElementId.isProblem(id)) return on.problem(id);
    if (ElementId.isDecision(id)) return on.decision(id);
    if (ElementId.isModule(id)) return on.module(id);
    if (ElementId.isBuildingBlock(id)) return on.buildingBlock(id);
    if (ElementId.isRule(id)) return on.rule(id);
    if (ElementId.isScenario(id)) return on.scenario(id);
    if (ElementId.isActor(id)) return on.actor(id);
    if (ElementId.isManualProcess(id)) return on.manualProcess(id);
    if (ElementId.isDeployableUnit(id)) return on.deployableUnit(id);
    if (ElementId.isLibrary(id)) return on.library(id);
    if (ElementId.isLayer(id)) return on.layer(id);
    if (ElementId.isDeploymentContainer(id)) return on.deploymentContainer(id);
    return on.behavior(id);
  },
});
export type ElementId = z.infer<typeof elementIdSchema>;

type ElementIdHandlers<R> = {
  system: (id: SystemId) => R;
  problem: (id: ProblemId) => R;
  decision: (id: DecisionId) => R;
  module: (id: ModuleId) => R;
  buildingBlock: (id: BuildingBlockId) => R;
  behavior: (id: BehaviorId) => R;
  rule: (id: RuleId) => R;
  scenario: (id: ScenarioId) => R;
  actor: (id: ActorId) => R;
  manualProcess: (id: ManualProcessId) => R;
  deployableUnit: (id: DeployableUnitId) => R;
  library: (id: LibraryId) => R;
  layer: (id: LayerId) => R;
  deploymentContainer: (id: DeploymentContainerId) => R;
};

function pathOf(id: ElementId): string {
  return id.slice(id.indexOf('|') + 1);
}

function parentPathOf(id: ElementId): string {
  return pathOf(id).split('.').slice(0, -1).join('.');
}

function childPath(parent: ElementId, name: string): string {
  return `${pathOf(parent)}.${ElementName.parse(name)}`;
}
