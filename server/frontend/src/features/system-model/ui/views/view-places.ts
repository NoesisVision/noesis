import type { View } from '#backend/app/views/views.ts';
import {
  choiceOf,
  choiceWithin,
  type Exploration,
  type ExplorationGraph,
  type ExploredElement,
  graphOf,
  hiddenBy,
  NO_SLOTS_HIDDEN,
  type RelationKind,
  type Slice,
} from '../../system-model-exploration.ts';
import type { ExplorationNode } from '../exploration/exploration-node.ts';
import { nodeOf } from '../exploration/exploration-nodes.ts';
import {
  recallSteps,
  rememberSteps,
  sliceDiagramId,
} from '../exploration/exploration-steps.ts';
import {
  inGraphOrder,
  type PlacedElement,
} from '../exploration/layout-exploration.ts';

export type Places = View['places'];

const USUAL_RELATIONS: ReadonlySet<RelationKind> = new Set([
  'contains',
  'state',
  'input',
  'output',
  'invokes',
  'actorInvokes',
]);

export function placedFrom(
  graph: ExplorationGraph,
  places: Places,
): PlacedElement[] {
  const holding = new Set(graph.elements.map(({ parent }) => parent));
  return graph.elements.flatMap((element) => {
    const rect = places[element.id];
    if (rect === undefined) return [];
    const round = element.parent === null ? undefined : places[element.parent];
    return {
      element,
      x: rect.x - (round?.x ?? 0),
      y: rect.y - (round?.y ?? 0),
      width: rect.width,
      height: rect.height,
      holds: holding.has(element.id),
    };
  });
}

export function placesOfNodes(nodes: readonly ExplorationNode[]): Places {
  const byId = new Map(
    nodes
      .filter(({ data }) => data.leaving !== true)
      .map(({ data, position, width, height }) => [
        data.placed.element.id,
        {
          parent: data.placed.element.parent,
          x: position.x,
          y: position.y,
          width: width ?? data.placed.width,
          height: height ?? data.placed.height,
        },
      ]),
  );
  const places: Places = {};
  const read = (id: string): Places[string] | undefined => {
    if (places[id] !== undefined) return places[id];
    const one = byId.get(id);
    if (one === undefined) return undefined;
    const round = one.parent === null ? undefined : read(one.parent);
    return (places[id] = {
      x: one.x + (round?.x ?? 0),
      y: one.y + (round?.y ?? 0),
      width: one.width,
      height: one.height,
    });
  };
  for (const id of byId.keys()) read(id);
  return places;
}

export function samePlaces(one: Places, other: Places): boolean {
  const near = (a: number, b: number) => Math.abs(a - b) < 1;
  return (
    Object.keys(one).length === Object.keys(other).length &&
    Object.entries(one).every(([id, rect]) => {
      const was = other[id];
      return (
        was !== undefined &&
        near(rect.x, was.x) &&
        near(rect.y, was.y) &&
        near(rect.width, was.width) &&
        near(rect.height, was.height)
      );
    })
  );
}

export function seedFromPlaces(
  slice: Slice,
  places: Places,
  exploration: Exploration,
  elements: ReadonlyMap<string, ExploredElement>,
  diagramId: string,
): void {
  const diagram = sliceDiagramId(diagramId, slice.id);
  if (recallSteps(diagram, elements) !== null) return;
  const choice = choiceWithin(choiceOf(slice), exploration);
  const graph = graphOf(exploration, {
    relations: USUAL_RELATIONS,
    slotsHidden: NO_SLOTS_HIDDEN,
    hidden: hiddenBy(choice, exploration),
    picks: choice.picks,
  });
  const placed = placedFrom(graph, places);
  if (placed.length === 0 || placed.length < graph.elements.length) return;
  rememberSteps(diagram, {
    at: 0,
    list: [
      {
        choice,
        relations: USUAL_RELATIONS,
        slotsHidden: NO_SLOTS_HIDDEN,
        nodes: inGraphOrder(graph, placed).map(nodeOf),
      },
    ],
  });
}
