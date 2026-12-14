import type {
  DrawnElement,
  DrawnRelation,
  ExplorationGraph,
} from '../src/features/system-model/system-model-exploration';

/*
 * A small diagram written out by hand, for the exploration's specs: its
 * elements, each inside its parent, and the relations between them.
 */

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

/** The elements and relations drawn, with nothing folded or badged. */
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

/** A block's card, for a spec of where cards are placed. */
export const card = (
  id: string,
  parent: string | null = null,
): DrawnElement => ({
  ...element('building_block', id, parent),
  pattern: 'aggregate',
});

/** Elements joined by one kind of relation, each pair from one to the other. */
export const graphOf = (
  elements: DrawnElement[],
  joined: [string, string][],
): ExplorationGraph =>
  drawingOf(
    elements,
    joined.map(([source, target]) => relation('invokes', source, target)),
  );
