import type {
  DrawnElement,
  DrawnRelation,
  ExplorationGraph,
} from '../src/features/system-model/system-model-exploration';

export const element = (
  kind: DrawnElement['kind'],
  id: string,
  parent: string | null = null,
): DrawnElement => ({
  id,
  kind,
  name: id,
  pattern: null,
  container: parent,
  parent,
});

export const relation = (
  kind: DrawnRelation['kind'],
  source: string,
  target: string,
): DrawnRelation => ({
  id: `${kind}:${source}->${target}`,
  kind,
  source,
  target,
});

export const drawingOf = (
  elements: DrawnElement[],
  relations: DrawnRelation[],
): ExplorationGraph => ({
  elements,
  relations,
  badges: new Map(),
  folded: new Set(),
  noOutput: new Set(),
  parentless: new Set(),
});

export const card = (
  id: string,
  parent: string | null = null,
): DrawnElement => ({
  ...element('building_block', id, parent),
  pattern: 'aggregate',
});

export const graphOf = (
  elements: DrawnElement[],
  joined: [string, string][],
): ExplorationGraph =>
  drawingOf(
    elements,
    joined.map(([source, target]) => relation('invokes', source, target)),
  );
