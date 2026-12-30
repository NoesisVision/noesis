import type {
  ActorId,
  BehaviorId,
  BuildingBlockId,
  DecisionId,
  ElementId,
  ManualProcessId,
  ModuleId,
  ProblemId,
  RuleId,
  ScenarioId,
} from '#backend/app/element-id.ts';

const MODULE = 'module|';
const BUILDING_BLOCK = 'building_block|';
const BEHAVIOR = 'behavior|';
const RULE = 'rule|';
const SCENARIO = 'scenario|';
const ACTOR = 'actor|';
const MANUAL_PROCESS = 'manual_process|';
const PROBLEM = 'problem|';
const DECISION = 'decision|';

export type IdKind =
  | 'module'
  | 'building_block'
  | 'behavior'
  | 'rule'
  | 'scenario'
  | 'actor'
  | 'manual_process'
  | 'problem'
  | 'decision';

type IdOrWire<Expected extends ElementId, Given extends string> =
  Given extends Exclude<ElementId, Expected> ? never : Given;

export const addressOf = (id: string) => id.slice(id.indexOf('|') + 1);

export const nameOf = (id: string) => addressOf(id).split('.').at(-1) ?? id;

export const blockOfRef = (type: string): BuildingBlockId | null =>
  isBuildingBlock(type) ? type : null;

export function kindOf(id: string): IdKind {
  if (isBehavior(id)) return 'behavior';
  if (isBuildingBlock(id)) return 'building_block';
  if (isModule(id)) return 'module';
  if (isRule(id)) return 'rule';
  if (isScenario(id)) return 'scenario';
  if (isActor(id)) return 'actor';
  if (isManualProcess(id)) return 'manual_process';
  if (isProblem(id)) return 'problem';
  if (isDecision(id)) return 'decision';
  throw new Error(`Not an element id: ${id}`);
}

export const ownerOf = <Given extends string>(
  behaviorId: IdOrWire<BehaviorId, Given>,
): BuildingBlockId => {
  if (!isBehavior(behaviorId))
    throw new Error(`Not a behavior id: ${behaviorId}`);
  return asBuildingBlock(`${BUILDING_BLOCK}${parentAddressOf(behaviorId)}`);
};

export function moduleOf(elementId: string): ModuleId {
  if (isModule(elementId)) return elementId;
  if (isBehavior(elementId)) return moduleOf(ownerOf(elementId));
  if (isScenario(elementId)) {
    const illustrated = illustratedBy(elementId);
    if (isManualProcess(illustrated))
      throw new Error(
        `A scenario of a manual process is in no module: ${elementId}`,
      );
    return moduleOf(illustrated);
  }
  if (isBuildingBlock(elementId) || isRule(elementId))
    return asModule(`${MODULE}${parentAddressOf(elementId)}`);
  throw new Error(`Not an element id: ${elementId}`);
}

export const blockIdAt = (address: string): BuildingBlockId =>
  asBuildingBlock(`${BUILDING_BLOCK}${address}`);

export const behaviorIdAt = (address: string): BehaviorId =>
  asBehavior(`${BEHAVIOR}${address}`);

export const moduleIdAt = (address: string): ModuleId =>
  asModule(`${MODULE}${address}`);

export function parentOf(
  id: string,
): ModuleId | BuildingBlockId | RuleId | ManualProcessId | null {
  if (!addressOf(id).includes('.') || isTopLevel(id)) return null;
  if (isBehavior(id)) return ownerOf(id);
  if (isScenario(id)) return illustratedBy(id);
  return asModule(`${MODULE}${parentAddressOf(id)}`);
}

export function illustratedBy(scenarioId: string): RuleId | ManualProcessId {
  const parent = parentAddressOf(scenarioId);
  return parent.includes('.')
    ? (`${RULE}${parent}` as RuleId)
    : (`${MANUAL_PROCESS}${parent}` as ManualProcessId);
}

export const isElementId = (value: string): boolean =>
  isModule(value) ||
  isBuildingBlock(value) ||
  isBehavior(value) ||
  isRule(value) ||
  isScenario(value) ||
  isActor(value) ||
  isManualProcess(value) ||
  isProblem(value) ||
  isDecision(value);

const isTopLevel = (id: string): boolean =>
  isActor(id) || isManualProcess(id) || isProblem(id) || isDecision(id);

const PREFIX_OF = {
  module: MODULE,
  building_block: BUILDING_BLOCK,
  behavior: BEHAVIOR,
  rule: RULE,
  scenario: SCENARIO,
  actor: ACTOR,
  manual_process: MANUAL_PROCESS,
  problem: PROBLEM,
  decision: DECISION,
} as const satisfies Record<IdKind, string>;

export const prefixOf = (kind: IdKind): string => PREFIX_OF[kind];

export const idPrefixOf = (id: string): string =>
  id.slice(0, id.indexOf('|') + 1);

export const childIdOf = (
  kind: keyof typeof PREFIX_OF,
  parent: string | null,
  name: string,
): string =>
  `${PREFIX_OF[kind]}${parent === null ? '' : `${addressOf(parent)}.`}${name}`;

export function isWithin(id: string, ancestor: string): boolean {
  if (id === ancestor) return true;
  if (!addressOf(id).startsWith(`${addressOf(ancestor)}.`)) return false;
  return (
    (isModule(ancestor) && !isProcessScenario(id)) ||
    (isBuildingBlock(ancestor) && isBehavior(id)) ||
    ((isRule(ancestor) || isManualProcess(ancestor)) && isScenario(id))
  );
}

export function parentAddressOf(id: string): string {
  const address = addressOf(id);
  return address.slice(0, Math.max(0, address.lastIndexOf('.')));
}

export const behaviorLabelOf = (behaviorId: string): string =>
  `${nameOf(ownerOf(behaviorId))}.${nameOf(behaviorId)}`;

function isModule(id: string): id is ModuleId {
  return id.startsWith(MODULE);
}

export function isBuildingBlock(id: string): id is BuildingBlockId {
  return id.startsWith(BUILDING_BLOCK);
}

function isBehavior(id: string): id is BehaviorId {
  return id.startsWith(BEHAVIOR);
}

function isRule(id: string): id is RuleId {
  return id.startsWith(RULE);
}

function isScenario(id: string): id is ScenarioId {
  return id.startsWith(SCENARIO);
}

const isProcessScenario = (id: string): boolean =>
  isScenario(id) && isManualProcess(illustratedBy(id));

function isActor(id: string): id is ActorId {
  return id.startsWith(ACTOR);
}

function isManualProcess(id: string): id is ManualProcessId {
  return id.startsWith(MANUAL_PROCESS);
}

export function isProblem(id: string): id is ProblemId {
  return id.startsWith(PROBLEM);
}

export function isDecision(id: string): id is DecisionId {
  return id.startsWith(DECISION);
}

function asModule(id: string): ModuleId {
  if (!isModule(id)) throw new Error(`Not a module id: ${id}`);
  return id;
}

export function asBuildingBlock(id: string): BuildingBlockId {
  if (!isBuildingBlock(id)) throw new Error(`Not a building block id: ${id}`);
  return id;
}

export function asBehavior(id: string): BehaviorId {
  if (!isBehavior(id)) throw new Error(`Not a behavior id: ${id}`);
  return id;
}
