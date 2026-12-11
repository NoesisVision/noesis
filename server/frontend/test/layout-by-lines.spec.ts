import { describe, expect, it } from 'bun:test';
import { SystemModel } from '#backend/app/system-model/system-model.ts';
import {
  type DrawnElement,
  type ExplorationGraph,
  explorationOf,
  graphOf as drawnOf,
} from '../src/features/system-model/system-model-exploration';
import { layoutByLines } from '../src/features/system-model/ui/exploration/layout-by-lines';
import {
  layoutExploration,
  type PlacedElement,
} from '../src/features/system-model/ui/exploration/layout-exploration';
import { linesRead } from './drawn-lines';
// Copies of the examples' committed scans, kept with the specs.
import discounts from './fixtures/discounts-java.system-model.json';
import ecommerce from './fixtures/ecommerce-dotnet.system-model.json';

const card = (id: string, parent: string | null = null): DrawnElement => ({
  id,
  kind: 'building_block',
  name: id,
  pattern: 'aggregate',
  container: parent,
  parent,
});

const graphOf = (
  elements: DrawnElement[],
  joined: [string, string][],
): ExplorationGraph => ({
  elements,
  relations: joined.map(([source, target]) => ({
    id: `invokes:${source}->${target}`,
    kind: 'invokes',
    source,
    target,
  })),
  badges: new Map(),
  folded: new Set(),
  noOutput: new Set(),
  parentless: new Set(),
});

/** Everything in a scan drawn, with the relations the exploration opens with. */
const allDrawnOf = (scanned: unknown): ExplorationGraph => {
  const exploration = explorationOf(SystemModel.parse(scanned));
  return drawnOf(exploration, {
    hidden: new Set(),
    relations: new Set([
      'contains',
      'state',
      'collaborator',
      'input',
      'output',
      'invokes',
      'performs',
    ]),
    picks: {
      added: new Set(exploration.elements.map(({ id }) => id)),
      removed: new Set(),
    },
  });
};

/** Whether no two elements of one container overlap. */
const apart = (placed: readonly PlacedElement[]) =>
  placed.every((one) =>
    placed.every(
      (other) =>
        one === other ||
        one.element.parent !== other.element.parent ||
        one.x + one.width <= other.x ||
        other.x + other.width <= one.x ||
        one.y + one.height <= other.y ||
        other.y + other.height <= one.y,
    ),
  );

describe('reading the lines of a placed exploration', () => {
  it('counts a line between two frames through a third, once for all its relations', () => {
    // Three frames in a row, as the placing by kinds sets them out.
    const frames = ['One', 'Two', 'Three'].map((name) => card(name));
    const held = frames.map(({ id }) => card(`${id}.does`, id));
    const graph = graphOf(
      [...frames, ...held],
      [
        ['One.does', 'Three.does'],
        ['Three.does', 'One.does'],
      ],
    );
    const read = linesRead(graph, [
      ...frames.map((element, at) => ({
        element,
        holds: true,
        x: at * 400,
        y: 0,
        width: 300,
        height: 200,
      })),
      ...held.map((element) => ({
        element,
        holds: false,
        x: 20,
        y: 60,
        width: 200,
        height: 56,
      })),
    ]);
    expect(read).toMatchObject({
      bundles: 1,
      bundlesThrough: 1,
      bundlesThroughWeighted: 2,
      cardsThrough: 0,
    });
  });
});

describe('placing the exploration by its lines', () => {
  it('takes a line out from through the card between its ends', () => {
    const graph = graphOf([card('A'), card('B'), card('C')], [['A', 'C']]);
    expect(
      linesRead(graph, layoutExploration(graph).elements).cardsThrough,
    ).toBe(1);
    expect(linesRead(graph, layoutByLines(graph).elements).cardsThrough).toBe(
      0,
    );
  });

  it('sets out what starts lines before where they end', () => {
    const graph = graphOf(
      [card('A'), card('B'), card('C'), card('D')],
      [
        ['D', 'C'],
        ['C', 'B'],
      ],
    );
    const at = new Map(
      layoutByLines(graph).elements.map((each) => [each.element.id, each]),
    );
    const read = (id: string) => at.get(id)!.y * 10_000 + at.get(id)!.x;
    expect(read('D')).toBeLessThan(read('C'));
    expect(read('C')).toBeLessThan(read('B'));
  });

  it('places what one frame holds, from the corner of its room', () => {
    const frame = card('Frame');
    const held = ['A', 'B', 'C'].map((name) => card(name, 'Frame'));
    const graph = graphOf(
      [frame, ...held, card('Outside')],
      [
        ['A', 'C'],
        ['B', 'Outside'],
      ],
    );
    const inside = layoutByLines(graph, 'Frame').elements;
    expect(inside.map(({ element }) => element.id).toSorted()).toEqual([
      'A',
      'B',
      'C',
    ]);
    expect(Math.min(...inside.map(({ x }) => x))).toBe(0);
    expect(Math.min(...inside.map(({ y }) => y))).toBe(0);
    expect(linesRead(graph, inside).cardsThrough).toBe(0);
  });

  it('runs no line through an element of ecommerce-dotnet, drawn whole', () => {
    const graph = allDrawnOf(ecommerce);
    const byKinds = linesRead(graph, layoutExploration(graph).elements);
    const placed = layoutByLines(graph).elements;
    const byLines = linesRead(graph, placed);
    expect(byKinds.bundlesThrough).toBeGreaterThan(0);
    expect(byLines).toMatchObject({ bundlesThrough: 0, cardsThrough: 0 });
    expect(placed).toHaveLength(graph.elements.length);
    expect(apart(placed)).toBe(true);
    // Placed again, it is placed the same.
    expect(layoutByLines(graph).elements).toEqual(placed);
  });

  it('runs no line through an element of discounts-java, drawn whole', () => {
    const graph = allDrawnOf(discounts);
    expect(linesRead(graph, layoutByLines(graph).elements)).toMatchObject({
      bundlesThrough: 0,
      cardsThrough: 0,
    });
  });
});
