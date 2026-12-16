import { describe, expect, it } from 'bun:test';
import type { ExplorationGraph } from '../src/features/system-model/system-model-exploration';
import {
  layoutByRelations,
  tangleOf,
} from '../src/features/system-model/ui/exploration/layout-by-relations';
import {
  layoutExploration,
  type PlacedElement,
  SPACING,
  type Stood,
} from '../src/features/system-model/ui/exploration/layout-exploration';
import { card, graphOf } from './drawn-graph';

const onCanvas = (placed: readonly PlacedElement[]) => {
  const at = new Map<string, PlacedElement>();
  for (const each of placed) {
    const round =
      each.element.parent === null ? undefined : at.get(each.element.parent);
    at.set(each.element.id, {
      ...each,
      x: each.x + (round?.x ?? 0),
      y: each.y + (round?.y ?? 0),
    });
  }
  return at;
};

describe('placing the exploration by its relations', () => {
  it('places by kinds, as the other placing does, when nothing is joined', () => {
    const graph = graphOf([card('A'), card('B'), card('C')], []);
    expect(layoutByRelations(graph)).toEqual(layoutExploration(graph));
  });

  it('sets two crossing edges side by side instead', () => {
    const graph = graphOf(
      [card('A'), card('B'), card('C'), card('D')],
      [
        ['A', 'D'],
        ['B', 'C'],
      ],
    );
    expect(tangleOf(graph, layoutExploration(graph).elements).crossings).toBe(
      1,
    );
    const placed = layoutByRelations(graph).elements;
    expect(tangleOf(graph, placed)).toMatchObject({ crossings: 0, through: 0 });
    expect(placed).toHaveLength(4);
  });

  it('takes an edge out from through the card between its ends', () => {
    const graph = graphOf([card('A'), card('B'), card('C')], [['A', 'C']]);
    expect(tangleOf(graph, layoutExploration(graph).elements).through).toBe(1);
    const at = onCanvas(layoutByRelations(graph).elements);
    expect(tangleOf(graph, [...at.values()]).through).toBe(0);
    const [a, c] = [at.get('A')!, at.get('C')!];
    const between = Math.max(
      Math.abs(a.x - c.x) - a.width,
      Math.abs(a.y - c.y) - a.height,
    );
    expect(between).toBe(SPACING);
  });

  it('reads a relation between what two frames hold as one between the frames', () => {
    const frames = ['One', 'Two', 'Three'].map((name) => card(name));
    const held = frames.map(({ id }) => card(`${id}.does`, id));
    const graph = graphOf([...frames, ...held], [['One.does', 'Three.does']]);
    const placed = layoutByRelations(graph).elements;
    expect(tangleOf(graph, placed)).toMatchObject({ through: 0, crossings: 0 });
    const at = onCanvas(placed);
    const [one, three] = [at.get('One')!, at.get('Three')!];
    expect(
      Math.max(
        Math.abs(one.x - three.x) - one.width,
        Math.abs(one.y - three.y) - one.height,
      ),
    ).toBe(SPACING);
    const ids = placed.map(({ element }) => element.id);
    for (const { id } of frames)
      expect(ids.indexOf(id)).toBeLessThan(ids.indexOf(`${id}.does`));
  });

  it('untangles no worse than it began, however it ends', () => {
    const names = ['A', 'B', 'C', 'D', 'E', 'F'];
    const graph = graphOf(
      names.map((name) => card(name)),
      [
        ...names.map((name, at): [string, string] => [
          name,
          names[(at + 1) % names.length]!,
        ]),
        ['A', 'D'],
        ['B', 'E'],
        ['C', 'F'],
      ],
    );
    const weigh = (placed: readonly PlacedElement[]) => {
      const { through, crossings } = tangleOf(graph, placed);
      return through * 10 + crossings * 6;
    };
    const placed = layoutByRelations(graph).elements;
    expect(weigh(placed)).toBeLessThanOrEqual(
      weigh(layoutExploration(graph).elements),
    );
    const at = [...onCanvas(placed).values()];
    expect(at).toHaveLength(6);
    for (const one of at)
      for (const other of at)
        if (one !== other)
          expect(
            one.x + one.width <= other.x ||
              other.x + other.width <= one.x ||
              one.y + one.height <= other.y ||
              other.y + other.height <= one.y,
          ).toBe(true);
  });

  it('reorders one frame alone, for the relations among what it holds', () => {
    const frame = card('Frame');
    const held = ['A', 'B', 'C'].map((name) => card(name, 'Frame'));
    const outside = card('Outside');
    const graph = graphOf(
      [frame, ...held, outside],
      [
        ['A', 'C'],
        ['B', 'Outside'],
      ],
    );
    const inside = layoutByRelations(graph, 'Frame').elements;
    expect(inside.map(({ element }) => element.id).toSorted()).toEqual([
      'A',
      'B',
      'C',
    ]);
    expect(Math.min(...inside.map(({ x }) => x))).toBe(0);
    expect(Math.min(...inside.map(({ y }) => y))).toBe(0);
    const at = new Map(inside.map((each) => [each.element.id, each]));
    const [a, c] = [at.get('A')!, at.get('C')!];
    expect(
      Math.max(Math.abs(a.x - c.x) - a.width, Math.abs(a.y - c.y) - a.height),
    ).toBe(SPACING);
  });

  it('gives what it has when its tries are up', () => {
    const graph = graphOf(
      [card('A'), card('B'), card('C'), card('D')],
      [
        ['A', 'D'],
        ['B', 'C'],
      ],
    );
    const placed = layoutByRelations(graph, null, {
      ms: 1000,
      tries: 0,
    }).elements;
    expect(placed.map(({ element }) => element.id).toSorted()).toEqual([
      'A',
      'B',
      'C',
      'D',
    ]);
  });
});

describe('placing again what was placed before', () => {
  const stoodIn = (placed: readonly PlacedElement[]): Stood =>
    new Map(placed.map(({ element, x, y }) => [element.id, { x, y }]));
  const movedBetween = (
    before: readonly PlacedElement[],
    after: readonly PlacedElement[],
  ) => {
    const was = stoodIn(before);
    return after
      .filter(({ element, x, y }) => {
        const at = was.get(element.id);
        return at !== undefined && (at.x !== x || at.y !== y);
      })
      .map(({ element }) => element.id);
  };
  const again = (graph: ExplorationGraph, before: readonly PlacedElement[]) =>
    layoutByRelations(graph, null, undefined, stoodIn(before)).elements;

  it('moves nothing when nothing has changed', () => {
    const names = ['A', 'B', 'C', 'D', 'E', 'F'];
    const graph = graphOf(
      names.map((name) => card(name)),
      [
        ['A', 'D'],
        ['B', 'E'],
        ['C', 'F'],
        ['A', 'F'],
      ],
    );
    const first = layoutByRelations(graph).elements;
    expect(again(graph, first)).toEqual(first);
  });

  it('does not move a card only to shorten an edge', () => {
    const graph = graphOf(
      [card('A'), card('B'), card('C'), card('D')],
      [['A', 'D']],
    );
    const stood = layoutExploration(graph).elements;
    expect(movedBetween(stood, layoutByRelations(graph).elements)).not.toEqual(
      [],
    );
    expect(movedBetween(stood, again(graph, stood))).toEqual([]);
  });

  it('moves two cards, and no more, to uncross two edges', () => {
    const graph = graphOf(
      [card('A'), card('B'), card('C'), card('D')],
      [
        ['A', 'D'],
        ['B', 'C'],
      ],
    );
    const stood = layoutExploration(graph).elements;
    const placed = again(graph, stood);
    expect(tangleOf(graph, placed).crossings).toBe(0);
    expect(movedBetween(stood, placed)).toHaveLength(2);
  });

  it('sets a card just put on the diagram after the rest, which stay', () => {
    const before = graphOf([card('A'), card('B'), card('C')], [['A', 'B']]);
    const stood = layoutByRelations(before).elements;
    const graph = graphOf(
      [card('New'), card('A'), card('B'), card('C')],
      [['A', 'B']],
    );
    const placed = again(graph, stood);
    expect(movedBetween(stood, placed)).toEqual([]);
    expect(placed.at(-1)?.element.id).toBe('New');
  });

  it('sets a card put back into the gap it left, so none of the rest moves', () => {
    const names = ['A', 'B', 'C', 'D', 'E', 'F'];
    const graph = graphOf(
      names.map((name) => card(name)),
      [],
    );
    const whole = layoutByRelations(graph).elements;
    const without = whole.filter(({ element }) => element.id !== 'B');
    const placed = again(graph, without);
    expect(movedBetween(without, placed)).toEqual([]);
    expect(placed.find(({ element }) => element.id === 'B')).toMatchObject(
      whole.find(({ element }) => element.id === 'B')!,
    );
  });

  it('keeps one frame’s elements where they stood, as the whole diagram’s', () => {
    const frame = card('Frame');
    const held = ['A', 'B', 'C', 'D'].map((name) => card(name, 'Frame'));
    const graph = graphOf([frame, ...held], [['A', 'D']]);
    const stood = stoodIn(layoutExploration(graph).elements);
    const inside = layoutByRelations(graph, 'Frame', undefined, stood).elements;
    const padding = { left: 16, top: 60 };
    for (const { element, x, y } of inside)
      expect({ x: x + padding.left, y: y + padding.top }).toEqual(
        stood.get(element.id)!,
      );
  });
});
