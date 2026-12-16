import type { OutlineChange } from '#/features/design-docs/ui/model-tree/model-outline.ts';
import {
  asBehavior,
  asBuildingBlock,
  blockOfRef,
  moduleOf,
  nameOf,
  ownerOf,
} from '#/shared/model/element-id.ts';
import type {
  DesignDocumentInput,
  DesignedBehaviorInput,
  DesignedBuildingBlockInput,
} from '#backend/app/design-docs/design-doc.ts';
import type {
  BehaviorId,
  BuildingBlockId,
  ModuleId,
} from '#backend/app/element-id.ts';
import type { BuildingBlockKind } from '#backend/app/system-model/system-model.ts';
import { architectureChecks } from './architecture-checks.ts';
import {
  type ArchitectureOutline,
  type Hexagon,
  isDrivenPort,
  type PlacedBehavior,
  type PlacedBlock,
  type PlacedElement,
  type PlacedRule,
} from './architecture-outline.ts';
import { findById, named, writtenIn } from './change-set.ts';
import { type DesignDocFieldInput, valueOf } from './design-doc-field.ts';
import { relationsFrom } from './relations.ts';
import { ruleNameOf, rulesUnder } from './rules.ts';

const DOMAIN_CORE = [
  'aggregate',
  'entity',
  'domain_service',
  'factory',
  'value_object',
  'command',
  'query',
  'event',
  'dto',
] as const satisfies readonly BuildingBlockKind[];
const APPLICATION_SERVICE = 'application_service' satisfies BuildingBlockKind;

export function architectureOf(
  document: DesignDocumentInput,
): ArchitectureOutline {
  const blocks = [...named(document.buildingBlocks)];
  const behaviors = [...named(document.behaviors)];
  const typeOf = new Map(
    blocks.map(([block]) => [block.id, valueOf(block.type)]),
  );
  const hexagons = new Map<ModuleId, Hexagon>();
  const unplaced: PlacedElement[] = [];
  const hexagonOf = (elementId: string) => {
    const moduleId = moduleOf(elementId);
    let hexagon = hexagons.get(moduleId);
    if (hexagon === undefined) {
      hexagon = emptyHexagon(moduleId, moduleNameOf(document, moduleId));
      hexagons.set(moduleId, hexagon);
    }
    return hexagon;
  };

  const callers = callersOf(document);
  const ports = new Set<BehaviorId>();
  for (const [item, change] of behaviors) {
    const owner = ownerOf(item.id);
    const type = typeOf.get(owner);
    if (type === undefined) {
      unplaced.push(behaviorElement(document, item, change));
      continue;
    }
    if (type !== APPLICATION_SERVICE) {
      if (type !== null && callers.reachesPast(item.id))
        hexagonOf(owner).exposed.push(behaviorElement(document, item, change));
      continue;
    }
    ports.add(asBehavior(item.id));
    hexagonOf(owner).drivingPorts.push({
      behavior: behaviorElement(document, item, change),
      service: owner,
      actors: callers.actorsOf(item.id),
      callerKnown: callers.isKnown(item.id),
    });
  }

  for (const [item, change] of blocks) {
    const own = behaviors
      .map(([behavior]) => behavior)
      .filter(
        (behavior) =>
          ownerOf(behavior.id) === item.id &&
          !ports.has(asBehavior(behavior.id)),
      );
    const element = blockElement(document, item, change, own);
    const ring = ringOf(element.pattern);
    if (ring === null) unplaced.push(element);
    else hexagonOf(item.id)[ring].push(element);
  }
  for (const hexagon of hexagons.values())
    hexagon.domainCore.sort(
      (a, b) => coreRank(a.pattern) - coreRank(b.pattern),
    );

  const drawn = [...hexagons.values()];
  return {
    hexagons: drawn,
    unplaced,
    checks: architectureChecks({ hexagons: drawn, unplaced }),
    needsAtPorts: needsAtPorts(document, drawn),
  };
}

function callersOf(document: DesignDocumentInput) {
  const actors = new Map<string, string[]>();
  const processes = new Map<string, string[]>();
  const behaviors = new Map<string, string[]>();
  const add = (map: Map<string, string[]>, key: string, value: string) =>
    map.set(key, [...(map.get(key) ?? []), value]);
  for (const relation of writtenIn(document.relations))
    if (relation.kind === 'actor_invokes_behavior')
      add(actors, relation.to, nameOf(relation.from));
    else if (relation.kind === 'manual_process_invokes_behavior')
      add(processes, relation.to, relation.from);
    else if (relation.kind === 'behavior_invokes_behavior')
      add(behaviors, relation.to, relation.from);
  return {
    actorsOf: (id: string) =>
      [...new Set(actors.get(id) ?? [])].sort((a, b) => a.localeCompare(b)),
    isKnown: (id: string) => actors.has(id) || processes.has(id),
    reachesPast: (id: string) =>
      actors.has(id) ||
      processes.has(id) ||
      (behaviors.get(id) ?? []).some(
        (caller) => moduleOf(caller) !== moduleOf(id),
      ),
  };
}

function needsAtPorts(
  document: DesignDocumentInput,
  hexagons: Hexagon[],
): ArchitectureOutline['needsAtPorts'] {
  const ports = hexagons.flatMap(({ drivingPorts }) => drivingPorts);
  return writtenIn(document.needs).map((need) => ({
    need,
    ports: ports
      .filter(({ behavior }) =>
        behavior.rules.some((rule) => rule.needs.includes(need.id)),
      )
      .map(({ behavior }) => behavior.id),
  }));
}

export interface InferredFlow {
  direction: 'gives' | 'takes';
  type: BuildingBlockId;
  other: { id: BehaviorId; name: string; owner: string };
  typeMatchOnly: boolean;
}

export function inferredFlowOf(
  document: DesignDocumentInput,
  outline: ArchitectureOutline,
  elementId: string,
): InferredFlow[] {
  const behaviors = writtenIn(document.behaviors).map((behavior) => ({
    id: asBehavior(behavior.id),
    inputs: blocksOf(inputTypesOf(document, behavior)),
    outputs: blocksOf(outputTypesOf(document, behavior)),
  }));
  const isOwn = (id: string) => id === elementId || ownerOf(id) === elementId;
  const ports = new Set(
    outline.hexagons.flatMap(({ drivingPorts }) =>
      drivingPorts.map(({ behavior }) => behavior.id),
    ),
  );
  const flows = new Map<string, InferredFlow>();
  for (const mine of behaviors.filter(({ id }) => isOwn(id)))
    for (const other of behaviors.filter(({ id }) => !isOwn(id))) {
      const flow = (
        direction: InferredFlow['direction'],
        type: BuildingBlockId,
      ) => {
        const taker = direction === 'gives' ? other.id : mine.id;
        const typeMatchOnly =
          moduleOf(mine.id) !== moduleOf(other.id) && !ports.has(taker);
        const key = `${direction}:${type}:${other.id}`;
        const known = flows.get(key);
        if (known) known.typeMatchOnly &&= typeMatchOnly;
        else
          flows.set(key, {
            direction,
            type,
            other: {
              id: other.id,
              name: nameOf(other.id),
              owner: nameOf(ownerOf(other.id)),
            },
            typeMatchOnly,
          });
      };
      for (const type of mine.outputs)
        if (other.inputs.has(type)) flow('gives', type);
      for (const type of mine.inputs)
        if (other.outputs.has(type)) flow('takes', type);
    }
  return [...flows.values()];
}

type Ring = 'applicationServices' | 'domainCore' | 'drivenPorts';

function ringOf(pattern: BuildingBlockKind | null): Ring | null {
  if (pattern === APPLICATION_SERVICE) return 'applicationServices';
  if (isDrivenPort(pattern)) return 'drivenPorts';
  if ((DOMAIN_CORE as readonly (BuildingBlockKind | null)[]).includes(pattern))
    return 'domainCore';
  return null;
}

const coreRank = (pattern: BuildingBlockKind | null) =>
  (DOMAIN_CORE as readonly (BuildingBlockKind | null)[]).indexOf(pattern);

function blockElement(
  document: DesignDocumentInput,
  block: DesignedBuildingBlockInput,
  change: OutlineChange,
  behaviors: DesignedBehaviorInput[],
): PlacedBlock {
  return {
    id: asBuildingBlock(block.id),
    name: nameOf(block.id),
    pattern: valueOf(block.type),
    change,
    uses: usesOf(block.id, [
      ...slotTypesOf(document, 'property', block.id),
      ...behaviors.flatMap((behavior) => typesOfBehavior(document, behavior)),
    ]),
    rules: behaviors.flatMap((behavior) => rulesOf(document, behavior.id)),
  };
}

function behaviorElement(
  document: DesignDocumentInput,
  behavior: DesignedBehaviorInput,
  change: OutlineChange,
): PlacedBehavior {
  return {
    id: asBehavior(behavior.id),
    name: nameOf(behavior.id),
    pattern: null,
    change,
    uses: usesOf(behavior.id, typesOfBehavior(document, behavior)),
    rules: rulesOf(document, behavior.id),
  };
}

const slotTypesOf = (
  document: DesignDocumentInput,
  kind: 'property' | 'parameter' | 'result',
  owner: string,
): (string | null)[] =>
  writtenIn<{ to?: DesignDocFieldInput<string> }>(
    relationsFrom(document, kind, owner),
  ).map(({ to }) => valueOf(to));

const inputTypesOf = (
  document: DesignDocumentInput,
  behavior: DesignedBehaviorInput,
) => slotTypesOf(document, 'parameter', behavior.id);

const outputTypesOf = (
  document: DesignDocumentInput,
  behavior: DesignedBehaviorInput,
) => slotTypesOf(document, 'result', behavior.id);

const typesOfBehavior = (
  document: DesignDocumentInput,
  behavior: DesignedBehaviorInput,
): (string | null)[] => [
  ...inputTypesOf(document, behavior),
  ...outputTypesOf(document, behavior),
];

const blocksOf = (types: (string | null)[]) => new Set(usesOf('', types));

function rulesOf(
  document: DesignDocumentInput,
  elementId: string,
): PlacedRule[] {
  return writtenIn(rulesUnder(document, elementId)).map((rule) => ({
    id: rule.id,
    name: ruleNameOf(rule),
    kind: valueOf(rule.kind),
    needs: valueOf(rule.needs) ?? [],
  }));
}

function usesOf(self: string, types: (string | null)[]): BuildingBlockId[] {
  const uses = new Set<BuildingBlockId>();
  for (const type of types) {
    const block = type === null ? null : blockOfRef(type);
    if (block !== null && block !== self) uses.add(block);
  }
  return [...uses];
}

function emptyHexagon(id: ModuleId, name: string): Hexagon {
  return {
    module: { id, name },
    drivingPorts: [],
    applicationServices: [],
    domainCore: [],
    drivenPorts: [],
    exposed: [],
  };
}

function moduleNameOf(document: DesignDocumentInput, moduleId: ModuleId) {
  return (
    valueOf(findById(document.modules, moduleId)?.name) ?? nameOf(moduleId)
  );
}
