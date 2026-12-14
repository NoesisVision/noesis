import type {
  ActorId,
  BehaviorId,
  BuildingBlockId,
  ElementId,
  ManualProcessId,
  ModuleId,
  RuleId,
  ScenarioId,
} from '#backend/app/element-id.ts';

/*
 * The one place that reads an element's id: the rule `ElementId` states on
 * the server, read back off the strings the wire carries. An id is the kind
 * it is written with, a `|`, and a dotted address; a behavior hangs under
 * its building block, a building block and a submodule under their module,
 * a root module under nothing — and a rule under the module of the behavior
 * that governs it, a scenario under the rule or the manual process it
 * illustrates. An actor and a manual process hang under nothing: their
 * address is their name.
 *
 * The ids are the server's own value objects, imported as types only: the
 * page may not run backend code, so an id is told by its prefix here, the
 * rest having been checked by the server that wrote it. What this file
 * builds comes back branded, and what it takes is a plain wire string or an
 * id of the kind it expects — never one of another kind.
 */

const MODULE = 'module|';
const BUILDING_BLOCK = 'building_block|';
const BEHAVIOR = 'behavior|';
const RULE = 'rule|';
const SCENARIO = 'scenario|';
const ACTOR = 'actor|';
const MANUAL_PROCESS = 'manual_process|';
/** A need's id: `need|`, then its own id. A need is no element of the model, but its id is written the same way. */
export const NEED = 'need|';

/** The kinds an element id is written with. */
export type IdKind =
  | 'module'
  | 'building_block'
  | 'behavior'
  | 'rule'
  | 'scenario'
  | 'actor'
  | 'manual_process';

/**
 * A wire string, or an id already known to be `Expected`: an id branded as
 * another kind is refused, so a `ModuleId` cannot go where a
 * `BuildingBlockId` is asked for.
 */
type IdOrWire<Expected extends ElementId, Given extends string> =
  Given extends Exclude<ElementId, Expected> ? never : Given;

/** An id's address: its dotted path, without the kind it is written with. */
export const addressOf = (id: string) => id.slice(id.indexOf('|') + 1);

/** The element's own name: `PaymentHold`, never `scheduling.payments.PaymentHold`. */
export const nameOf = (id: string) => addressOf(id).split('.').at(-1) ?? id;

/** The building block a slot's type names; null for a primitive. */
export const blockOfRef = (type: string): BuildingBlockId | null =>
  isBuildingBlock(type) ? type : null;

/** What an id names. An id of no element kind is a fault in the data, and says so. */
export function kindOf(id: string): IdKind {
  if (isBehavior(id)) return 'behavior';
  if (isBuildingBlock(id)) return 'building_block';
  if (isModule(id)) return 'module';
  if (isRule(id)) return 'rule';
  if (isScenario(id)) return 'scenario';
  if (isActor(id)) return 'actor';
  if (isManualProcess(id)) return 'manual_process';
  throw new Error(`Not an element id: ${id}`);
}

/** The building block a behavior is on. */
export const ownerOf = <Given extends string>(
  behaviorId: IdOrWire<BehaviorId, Given>,
): BuildingBlockId => {
  if (!isBehavior(behaviorId))
    throw new Error(`Not a behavior id: ${behaviorId}`);
  return asBuildingBlock(`${BUILDING_BLOCK}${parentAddressOf(behaviorId)}`);
};

/**
 * The module an element is in: a building block's, a behavior's building
 * block's, a scenario's rule's — and a module's own, since it is the module
 * it stands for. A manual process's scenario is in no module: it throws.
 */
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

/** The building block at an address: `a.b.C` is `building_block|a.b.C`. */
export const blockIdAt = (address: string): BuildingBlockId =>
  asBuildingBlock(`${BUILDING_BLOCK}${address}`);

/** The behavior at an address: `a.b.C.do` is `behavior|a.b.C.do`. */
export const behaviorIdAt = (address: string): BehaviorId =>
  asBehavior(`${BEHAVIOR}${address}`);

/** The module at an address: `a.b.C` is `module|a.b.C`. */
export const moduleIdAt = (address: string): ModuleId =>
  asModule(`${MODULE}${address}`);

/** What an element hangs under by its id; null for a root module, an actor or a manual process. */
export function parentOf(
  id: string,
): ModuleId | BuildingBlockId | RuleId | ManualProcessId | null {
  if (!addressOf(id).includes('.') || isTopLevel(id)) return null;
  if (isBehavior(id)) return ownerOf(id);
  if (isScenario(id)) return illustratedBy(id);
  return asModule(`${MODULE}${parentAddressOf(id)}`);
}

/**
 * What a scenario illustrates by its id: a manual process when its address
 * has one container, else a rule, which is always in a module.
 */
export function illustratedBy(scenarioId: string): RuleId | ManualProcessId {
  const parent = parentAddressOf(scenarioId);
  return parent.includes('.')
    ? (`${RULE}${parent}` as RuleId)
    : (`${MANUAL_PROCESS}${parent}` as ManualProcessId);
}

/** Whether a string is an element id of any kind, rather than a name or a primitive. */
export const isElementId = (value: string): boolean =>
  isModule(value) ||
  isBuildingBlock(value) ||
  isBehavior(value) ||
  isRule(value) ||
  isScenario(value) ||
  isActor(value) ||
  isManualProcess(value);

/** Whether an element hangs under nothing whatever its name: an actor, a manual process. */
const isTopLevel = (id: string): boolean => isActor(id) || isManualProcess(id);

const PREFIX_OF = {
  module: MODULE,
  building_block: BUILDING_BLOCK,
  behavior: BEHAVIOR,
  rule: RULE,
  scenario: SCENARIO,
  actor: ACTOR,
  manual_process: MANUAL_PROCESS,
} as const satisfies Record<IdKind, string>;

/** What an id of a kind starts with: `building_block|`. */
export const prefixOf = (kind: IdKind): string => PREFIX_OF[kind];

/** What an id starts with, its kind and `|`: `building_block|` of `building_block|a.B`. */
export const idPrefixOf = (id: string): string =>
  id.slice(0, id.indexOf('|') + 1);

/**
 * The id an element named `name` takes under `parent`: a root module under
 * nothing, a submodule or building block under a module, a behavior under
 * a building block.
 */
export const childIdOf = (
  kind: keyof typeof PREFIX_OF,
  parent: string | null,
  name: string,
): string =>
  `${PREFIX_OF[kind]}${parent === null ? '' : `${addressOf(parent)}.`}${name}`;

/**
 * Whether `id` is `ancestor` itself or sits under it: a module holds every
 * kind but a manual process's scenario, which is in no module whatever its
 * address; a building block holds only its behaviors, a rule and a manual
 * process only their scenarios.
 */
export function isWithin(id: string, ancestor: string): boolean {
  if (id === ancestor) return true;
  if (!addressOf(id).startsWith(`${addressOf(ancestor)}.`)) return false;
  return (
    (isModule(ancestor) && !isProcessScenario(id)) ||
    (isBuildingBlock(ancestor) && isBehavior(id)) ||
    ((isRule(ancestor) || isManualProcess(ancestor)) && isScenario(id))
  );
}

/** Where an element sits: its address without its own name, `a.b` of `a.b.C`; empty at the top. */
export function parentAddressOf(id: string): string {
  const address = addressOf(id);
  return address.slice(0, Math.max(0, address.lastIndexOf('.')));
}

/** A behavior as a reader names it apart from its module: `Order.place`. */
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

function asModule(id: string): ModuleId {
  if (!isModule(id)) throw new Error(`Not a module id: ${id}`);
  return id;
}

/** A wire id the server wrote as a building block's, as the `BuildingBlockId` it is. */
export function asBuildingBlock(id: string): BuildingBlockId {
  if (!isBuildingBlock(id)) throw new Error(`Not a building block id: ${id}`);
  return id;
}

/** A wire id the server wrote as a behavior's, as the `BehaviorId` it is. */
export function asBehavior(id: string): BehaviorId {
  if (!isBehavior(id)) throw new Error(`Not a behavior id: ${id}`);
  return id;
}
