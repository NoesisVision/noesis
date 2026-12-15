import { recordOf } from '#/shared/collections.ts';
import { kindLabelOf } from '#/shared/model/element-words.ts';
import { modelWordOf } from '#/shared/ui/title-case.ts';
import type { Dependency } from '#backend/app/system-model/dependencies.ts';
import type {
  BuildingBlockKind,
  Cardinality,
  SystemModel,
} from '#backend/app/system-model/system-model.ts';
import {
  CONTAINMENT,
  DRAWN_KINDS,
  DRAWN_OF_MODEL,
  DRAWN_RELATIONS,
  drawnIdOf,
  type DrawnRelationKind,
  type Pair,
} from './exploration-relations.ts';
import { type ModelSlots, slotsOf } from './exploration-slots.ts';

export type ExploredKind =
  | 'module'
  | 'building_block'
  | 'behavior'
  | 'actor'
  | 'manual_process'
  | 'deployable_unit'
  | 'library'
  | 'layer'
  | 'deployment_container';

export interface ExploredElement {
  id: string;
  kind: ExploredKind;
  name: string;
  pattern: BuildingBlockKind | null;
  container: string | null;
}

export interface Exploration {
  elements: ExploredElement[];
  edges: Record<DrawnRelationKind, Pair[]>;
  cardinalities: ReadonlyMap<string, readonly Cardinality[]>;
  slots: ModelSlots;
}

export function explorationOf(
  model: SystemModel,
  dependencies: readonly Dependency[] = [],
): Exploration {
  const containerOf = new Map<string, string>();
  for (const relation of model.relations)
    if (CONTAINMENT.has(relation.kind))
      containerOf.set(relation.to, relation.from);
  const container = (id: string) => containerOf.get(id) ?? null;
  const elements: ExploredElement[] = [
    ...model.modules.map((module) => ({
      id: module.id,
      kind: 'module' as const,
      name: module.name,
      pattern: null,
      container: container(module.id),
    })),
    ...model.buildingBlocks.map((block) => ({
      id: block.id,
      kind: 'building_block' as const,
      name: block.name,
      pattern: block.type,
      container: container(block.id),
    })),
    ...model.behaviors.map((behavior) => ({
      id: behavior.id,
      kind: 'behavior' as const,
      name: behavior.name,
      pattern: null,
      container: container(behavior.id),
    })),
    ...model.actors.map((actor) => ({
      id: actor.id,
      kind: 'actor' as const,
      name: actor.name,
      pattern: null,
      container: null,
    })),
    ...model.manualProcesses.map((process) => ({
      id: process.id,
      kind: 'manual_process' as const,
      name: process.name,
      pattern: null,
      container: null,
    })),
    ...artifactsOf(model).map(({ kind, element }) => ({
      id: element.id,
      kind,
      name: element.name,
      pattern: null,
      container: null,
    })),
  ];

  const joinable = new Set<string>(
    [
      ...model.modules,
      ...model.buildingBlocks,
      ...model.behaviors,
      ...model.actors,
      ...model.manualProcesses,
      ...artifactsOf(model).map(({ element }) => element),
    ].map(({ id }) => id),
  );
  const known = (id: string) => joinable.has(id);
  const pairs = new Map<DrawnRelationKind, Map<string, Pair>>(
    DRAWN_RELATIONS.map(({ kind }) => [kind, new Map()]),
  );
  const calls: { from: string; to: string; order: number }[] = [];
  const cardinalities = new Map<string, Cardinality[]>();
  for (const relation of [...model.relations, ...dependencies]) {
    const { from, to } = relation;
    const kind = DRAWN_OF_MODEL.get(relation.kind);
    if (kind === undefined || from === to || !known(from) || !known(to))
      continue;
    if (relation.kind === 'behavior_invokes_behavior')
      calls.push({ from, to, order: relation.order });
    else if (relation.kind === 'manual_process_invokes_behavior')
      calls.push({ from, to, order: 0 });
    else pairs.get(kind)?.set(`${from}->${to}`, [from, to]);
    if ('cardinality' in relation) {
      const id = drawnIdOf(kind, from, to);
      const found = cardinalities.get(id) ?? [];
      if (!found.includes(relation.cardinality))
        cardinalities.set(id, [...found, relation.cardinality]);
    }
  }
  const edges = recordOf(DRAWN_KINDS, (kind): Pair[] => [
    ...(pairs.get(kind)?.values() ?? []),
  ]);
  edges.invokes = calls
    .sort(
      (a, b) =>
        byCodeUnit(a.from, b.from) ||
        a.order - b.order ||
        byCodeUnit(a.to, b.to),
    )
    .map(({ from, to }): Pair => [from, to]);
  return { elements, edges, cardinalities, slots: slotsOf(model) };
}

const artifactsOf = (model: SystemModel) => [
  ...model.deployableUnits.map((element) => ({
    kind: 'deployable_unit' as const,
    element,
  })),
  ...model.libraries.map((element) => ({ kind: 'library' as const, element })),
  ...model.layers.map((element) => ({ kind: 'layer' as const, element })),
  ...model.deploymentContainers.map((element) => ({
    kind: 'deployment_container' as const,
    element,
  })),
];

const byCodeUnit = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

export const groupOf = (element: ExploredElement): string =>
  element.pattern ?? element.kind;

export const groupLabelOf = (group: string): string => modelWordOf(group);

export const kindWordOf = (element: ExploredElement): string =>
  element.pattern === null
    ? kindLabelOf(element.kind)
    : `${kindLabelOf(element.kind)} · ${groupLabelOf(element.pattern)}`;
