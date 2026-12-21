import { describe, expect, it } from 'bun:test';
import { SystemModel } from '#backend/app/system-model/system-model.ts';
import {
  type ExplorationGraph,
  explorationOf,
  graphOf as drawnOf,
} from '../src/features/system-model/system-model-exploration';
import { layoutByLines } from '../src/features/system-model/ui/exploration/layout-by-lines';
import {
  layoutExploration,
  type PlacedElement,
} from '../src/features/system-model/ui/exploration/layout-exploration';
import { card, graphOf } from './drawn-graph';
import { linesRead } from './drawn-lines';
import discounts from './fixtures/discounts-java.system-model.json';
import ecommerce from './fixtures/ecommerce-dotnet.system-model.json';

const allDrawnOf = (scanned: unknown): ExplorationGraph => {
  const exploration = explorationOf(SystemModel.parse(scanned));
  return drawnOf(exploration, {
    hidden: new Set(),
    relations: new Set([
      'contains',
      'state',
      'input',
      'output',
      'invokes',
      'actorInvokes',
    ]),
    picks: {
      added: new Set(exploration.elements.map(({ id }) => id)),
      removed: new Set(),
    },
  });
};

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

  it('keeps every element, apart, when its search is cut short', () => {
    const many = Array.from({ length: 40 }, (_, at) => card(`C${at}`, 'Frame'));
    const graph = graphOf(
      [card('Frame'), ...many],
      many.map((one, at) => [one.id, many[(at * 7 + 3) % many.length]!.id]),
    );
    const placed = layoutByLines(graph, null, {
      ms: Infinity,
      tries: 5,
    }).elements;
    expect(placed).toHaveLength(graph.elements.length);
    expect(
      apart(placed.filter(({ element }) => element.parent === 'Frame')),
    ).toBe(true);
  });

  it('gives up once its time is spent, telling how far it is on the way', () => {
    const many = Array.from({ length: 40 }, (_, at) => card(`C${at}`, 'Frame'));
    const graph = graphOf(
      [card('Frame'), ...many],
      many.map((one, at) => [one.id, many[(at * 7 + 3) % many.length]!.id]),
    );
    const told: number[] = [];
    const start = performance.now();
    layoutByLines(graph, null, { ms: 100, tries: Infinity }, (share) =>
      told.push(share),
    );
    expect(performance.now() - start).toBeLessThan(2000);
    expect(told.every((share) => share > 0 && share <= 1)).toBe(true);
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

  it('runs far fewer lines through the elements of ecommerce-dotnet, drawn whole', () => {
    const graph = allDrawnOf(ecommerce);
    const byKinds = linesRead(graph, layoutExploration(graph).elements);
    const placed = layoutByLines(graph).elements;
    const byLines = linesRead(graph, placed);
    expect(byKinds.bundlesThrough).toBeGreaterThan(0);
    expect(byLines.bundlesThrough).toBeLessThan(byKinds.bundlesThrough / 5);
    expect(byLines.cardsThrough).toBe(0);
    expect(placed).toHaveLength(graph.elements.length);
    expect(apart(placed)).toBe(true);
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
