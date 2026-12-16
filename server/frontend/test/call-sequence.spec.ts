import { describe, expect, it } from 'bun:test';
import {
  callIndexOf,
  callSequenceOf,
  entriesOf,
  foldOf,
  lifelineOf,
  SEQUENCE_LIMITS,
} from '../src/features/system-model/call-sequence';
import type {
  ExploredElement,
  Pair,
} from '../src/features/system-model/system-model-exploration';
import {
  callWords,
  foldWords,
  sequenceDbOf,
} from '../src/features/system-model/ui/exploration/call-sequence-diagram';
import { hasSequence } from '../src/features/system-model/ui/exploration/use-reaches';
import {
  type Drawing,
  drawingBetween,
} from '../src/shared/ui/mermaid-canvas/eased-drawing';
import { sequenceOf } from '../src/shared/ui/mermaid-canvas/mermaid-sequence';

/*
 * Two modules: orders, with two handlers, the order and its repository;
 * and pricing, whose rules call each other round in a ring.
 */
const module = (id: string): ExploredElement => ({
  id: `module|${id}`,
  kind: 'module',
  name: id,
  pattern: null,
  container: null,
});
const block = (module: string, name: string): ExploredElement => ({
  id: `building_block|${module}.${name}`,
  kind: 'building_block',
  name,
  pattern: null,
  container: `module|${module}`,
});
const behavior = (holder: ExploredElement, name: string): ExploredElement => ({
  id: `behavior|${holder.id.split('|')[1]}.${name}`,
  kind: 'behavior',
  name,
  pattern: null,
  container: holder.id,
});

const handler = block('orders', 'PlaceOrderHandler');
const quoter = block('orders', 'QuoteHandler');
const order = block('orders', 'Order');
const repository = block('orders', 'Orders');
const prices = block('pricing', 'Prices');
const rule = block('pricing', 'Rule');
const handle = behavior(handler, 'Handle');
const quote = behavior(quoter, 'Handle');
const place = behavior(order, 'Place');
const save = behavior(repository, 'Save');
const priceFor = behavior(prices, 'For');
const applyOn = behavior(rule, 'ApplyOn');
const cheaper = behavior(rule, 'Cheaper');
const elements = new Map(
  [
    module('orders'),
    module('pricing'),
    handler,
    quoter,
    order,
    repository,
    prices,
    rule,
    handle,
    quote,
    place,
    save,
    priceFor,
    applyOn,
    cheaper,
  ].map((each) => [each.id, each]),
);
// In the order of the calls, caller by caller, as the exploration has them.
const invokes: Pair[] = [
  [handle.id, priceFor.id],
  [handle.id, place.id],
  [handle.id, save.id],
  [place.id, priceFor.id],
  [priceFor.id, applyOn.id],
  [applyOn.id, cheaper.id],
  [cheaper.id, applyOn.id],
  [quote.id, priceFor.id],
];
const calls = callIndexOf(invokes, elements);
const read = (id: string, lifelines: 'block' | 'module' = 'block') =>
  callSequenceOf(calls, elements, id, lifelines);
const measure = (text: string) => text.length * 7;
const drawn = (id: string, open: ReadonlySet<string> | 'all') => {
  const sequence = read(id);
  const { db } = sequenceDbOf(
    foldOf(sequence, open),
    (entry) => entry,
    sequence.through,
  );
  return sequenceOf(db, measure)!;
};

describe('the whole run of calls a behavior takes part in', () => {
  it('starts at each entry point that reaches it, nearest first', () => {
    expect(entriesOf(calls, [priceFor.id])).toEqual([handle.id, quote.id]);
    expect(entriesOf(calls, [save.id])).toEqual([handle.id]);
  });

  it('starts at the behavior itself when nothing calls it, or only a cycle does', () => {
    expect(entriesOf(calls, [handle.id])).toEqual([handle.id]);
    const ring = callIndexOf([
      ['behavior|a', 'behavior|b'],
      ['behavior|b', 'behavior|a'],
    ]);
    expect(entriesOf(ring, ['behavior|a'])).toEqual(['behavior|a']);
  });

  it('draws each entry point’s calls whole, each followed through before the next', () => {
    const [first, second] = read(priceFor.id).runs;
    expect(first?.entry).toBe(handle.id);
    expect(first?.calls.map(callWords)).toEqual([
      'For',
      'ApplyOn',
      'Cheaper',
      '↺ ApplyOn',
      'Place',
      'For ⤴',
      'Save',
    ]);
    expect(second?.calls.map(callWords)).toEqual([
      'For',
      'ApplyOn',
      'Cheaper',
      '↺ ApplyOn',
    ]);
    // Named the same however the lifelines are read.
    expect(first?.calls.map(({ id }) => id)).toEqual(
      read(priceFor.id, 'module').runs[0]?.calls.map(({ id }) => id),
    );
  });

  it('marks each call to the behavior, wherever it falls, and not the calls it makes', () => {
    const through = (id: string) =>
      read(id).runs[0]!.calls.map((call) => call.through);
    expect(through(priceFor.id)).toEqual([
      true,
      false,
      false,
      false,
      false,
      true,
      false,
    ]);
    expect(through(save.id)).toEqual([
      false,
      false,
      false,
      false,
      false,
      false,
      true,
    ]);
    expect(read(save.id).through).toBe(repository.id);
  });

  it('reads a block as all its behaviors, its own lifeline the one it is read for', () => {
    const forBlock = read(prices.id);
    expect(forBlock.through).toBe(prices.id);
    expect(forBlock.runs.map(({ entry }) => entry)).toEqual([
      handle.id,
      quote.id,
    ]);
    expect(forBlock.runs[0]?.calls.filter((call) => call.through)).toHaveLength(
      2,
    );
    expect(read(order.id).runs[0]?.calls.map((call) => call.through)).toEqual(
      read(place.id).runs[0]?.calls.map((call) => call.through),
    );
  });

  it('draws a lifeline for each module, a call inside one to itself', () => {
    const { lifelines, runs, through } = read(save.id, 'module');
    expect(lifelines.map(({ id }) => id)).toEqual([
      'module|orders',
      'module|pricing',
    ]);
    expect(runs[0]?.calls[4]).toMatchObject({
      from: 'module|orders',
      to: 'module|orders',
      label: 'Place',
    });
    expect(through).toBe('module|orders');
  });

  it('finds an element read beside it on the lifeline it is drawn on, blocks or modules', () => {
    expect(lifelineOf(elements, place.id, 'block')).toBe(order.id);
    expect(lifelineOf(elements, order.id, 'block')).toBe(order.id);
    expect(lifelineOf(elements, place.id, 'module')).toBe('module|orders');
    expect(lifelineOf(elements, 'module|orders', 'module')).toBe(
      'module|orders',
    );
  });

  it('stops at the limit and says it was cut short', () => {
    const chain: Pair[] = Array.from(
      { length: SEQUENCE_LIMITS.depth + 5 },
      (_, at): Pair => [`behavior|b${at}`, `behavior|b${at + 1}`],
    );
    const { runs, cut } = callSequenceOf(
      callIndexOf(chain),
      new Map(),
      'behavior|b0',
      'block',
    );
    expect(runs[0]?.calls).toHaveLength(SEQUENCE_LIMITS.depth);
    expect(cut).toBeTrue();
  });

  it('counts the limit for each entry point, so one does not starve the next', () => {
    // The first entry point makes more calls than the limit; the second
    // reaches the behavior in one.
    const many: Pair[] = [
      ['behavior|first', 'behavior|focus'],
      ...Array.from({ length: SEQUENCE_LIMITS.calls + 5 }, (_, at): Pair => [
        'behavior|first',
        `behavior|leaf${at}`,
      ]),
      ['behavior|second', 'behavior|focus'],
    ];
    const { runs, cut } = callSequenceOf(
      callIndexOf(many),
      new Map(),
      'behavior|focus',
      'block',
    );
    expect(runs.map(({ calls: made }) => made.length)).toEqual([
      SEQUENCE_LIMITS.calls,
      1,
    ]);
    expect(runs.map((run) => run.cut)).toEqual([true, false]);
    expect(cut).toBeTrue();
  });

  it('is offered on a card that has calls, a block for its behaviors', () => {
    expect(hasSequence(save.id, { calls })).toBeTrue();
    expect(hasSequence(order.id, { calls })).toBeTrue();
    expect(hasSequence('module|orders', { calls })).toBeFalse();
  });
});

describe('names drawn as they are', () => {
  it('keeps a name’s `__`, `**` and backticks, which mermaid would read as marks', () => {
    const caller = behavior(handler, '__init__');
    const callee = behavior(order, 'Get**`Total`');
    const named = new Map([
      ...elements,
      [caller.id, caller],
      [callee.id, callee],
    ]);
    const sequence = callSequenceOf(
      callIndexOf([[caller.id, callee.id]], named),
      named,
      callee.id,
      'block',
    );
    const { db } = sequenceDbOf(
      foldOf(sequence, 'all'),
      (id) => id,
      sequence.through,
    );
    const { graph } = sequenceOf(db, measure)!;
    expect(graph.lines.map(({ label }) => label)).toEqual(
      expect.arrayContaining(['__init__', 'Get**`Total`']),
    );
  });
});

describe('the sequence folded at first', () => {
  it('keeps, of the first entry point, the way to the behavior and the behavior’s own calls, and folds its other steps', () => {
    const [first] = read(priceFor.id).runs;
    // Handle → For, For → ApplyOn, (ApplyOn → Cheaper, ↺ ApplyOn),
    // Handle → Place, Place → For, (Handle → Save: a step off the way).
    expect(first?.calls.map(({ kept }) => kept)).toEqual([
      true,
      true,
      false,
      false,
      true,
      true,
      false,
    ]);
  });

  it('keeps, of the other entry points, only the way to the behavior', () => {
    const [, second] = read(priceFor.id).runs;
    expect(second?.calls.map(({ kept }) => kept)).toEqual([
      true,
      false,
      false,
      false,
    ]);
  });

  it('folds each run of calls left out into one, on the lifeline that makes the first', () => {
    const folded = foldOf(read(priceFor.id), new Set());
    const folds = folded.runs.flatMap(({ items }) =>
      items.flatMap((item) => (item.kind === 'fold' ? [item.fold] : [])),
    );
    expect(folds).toEqual([
      { id: 'fold:0.2', lane: rule.id, calls: 2, lifelines: 0 },
      { id: 'fold:0.6', lane: handler.id, calls: 1, lifelines: 1 },
      { id: 'fold:1.1', lane: prices.id, calls: 3, lifelines: 0 },
    ]);
    expect(folded.shown).toBe(5);
    expect(folded.total).toBe(11);
    expect(foldWords(folds[2]!)).toBe('3 calls');
    expect(foldWords(folds[1]!)).toBe('1 call · 1 lifeline');
  });

  it('opens a fold alone, or all of them', () => {
    const one = foldOf(read(priceFor.id), new Set(['fold:1.1']));
    expect(one.shown).toBe(8);
    expect(foldOf(read(priceFor.id), 'all').shown).toBe(11);
  });

  it('leaves out the lifelines only folded calls reach, and counts them', () => {
    const folded = foldOf(read(save.id), new Set());
    // Only Handle → Save is on the way: the steps before it fold as one,
    // with the three lifelines only they reach.
    expect(folded.lifelines.map(({ name }) => name)).toEqual([
      'PlaceOrderHandler',
      'Orders',
    ]);
    const [fold] = folded.runs[0]!.items.flatMap((item) =>
      item.kind === 'fold' ? [item.fold] : [],
    );
    expect(fold).toMatchObject({ lane: handler.id, calls: 6, lifelines: 3 });
  });

  it('hands the canvas a frame for each entry point, each call by its own id, the behavior’s named', () => {
    const sequence = read(priceFor.id);
    const { db, through } = sequenceDbOf(
      foldOf(sequence, 'all'),
      (id) => id,
      sequence.through,
    );
    const messages = db.getMessages();
    expect(messages[0]).toEqual({
      type: db.LINETYPE['RECT_START'],
      id: `entry:${handle.id}`,
      message: `From ${handle.id}`,
    });
    // Its frame named for the entry point, so a press on it can pick it.
    expect(drawn(priceFor.id, 'all').graph.frames.map(({ id }) => id)).toEqual(
      expect.arrayContaining([`entry:${handle.id}`, `entry:${quote.id}`]),
    );
    // The entry point itself, called from outside, opens its calls.
    expect(messages[1]).toEqual({
      type: db.LINETYPE['FOUND'],
      id: '0.in',
      to: sequence.runs[0]!.lane,
      message: 'Handle',
    });
    // The call folded by default is marked as such, first.
    expect(messages[4]).toMatchObject({
      type: db.LINETYPE['FOLDED_START'],
      id: 'fold:0.2:band',
    });
    expect(messages[6]).toMatchObject({
      id: '0.3',
      message: '↺ ApplyOn',
      type: db.LINETYPE['DOTTED'],
    });
    expect([...through]).toEqual(['message-0.0', 'message-0.5', 'message-1.0']);
    // Drawn as a dot left of the entry point's lifeline, its line from there.
    const { graph, layout } = drawn(priceFor.id, 'all');
    const found = graph.lines.find(({ id }) => id === 'message-0.in');
    expect(found).toMatchObject({ source: 'found:0.in', label: 'Handle' });
    const dot = layout.rects.get('found:0.in')!;
    const lane = layout.rects.get(`p:${sequence.runs[0]!.lane}`)!;
    expect(dot.x).toBeGreaterThan(0);
    expect(dot.x).toBeLessThan(lane.x + lane.width / 2);
  });

  it('draws a fold as a hatched row across the diagram, its badge by the caller, a call the same line folded or not', () => {
    const folded = drawn(priceFor.id, new Set());
    const open = drawn(priceFor.id, 'all');
    const fold = folded.graph.boxes.find(({ id }) => id === 'fold:0.2');
    expect(fold).toMatchObject({ shape: 'fold', lines: ['2 calls'] });
    const band = folded.graph.frames.find(({ id }) => id === 'fold:0.2:band');
    expect(band).toMatchObject({ kind: 'folded', title: '' });
    const bandAt = folded.layout.rects.get('fold:0.2:band')!;
    const badgeAt = folded.layout.rects.get('fold:0.2')!;
    const participants = folded.graph.boxes
      .filter(({ id }) => id.startsWith('p:'))
      .map(({ id }) => folded.layout.rects.get(id)!);
    expect(bandAt.x).toBeLessThan(Math.min(...participants.map(({ x }) => x)));
    expect(bandAt.x + bandAt.width).toBeGreaterThan(
      Math.max(...participants.map(({ x, width }) => x + width)),
    );
    expect(badgeAt.y).toBeGreaterThan(bandAt.y);
    expect(badgeAt.y + badgeAt.height).toBeLessThan(bandAt.y + bandAt.height);
    // The lifeline runs on, unbroken, under the hatch.
    expect(
      folded.graph.lines.filter(({ id }) => id.startsWith('lifeline-')),
    ).toHaveLength(
      folded.graph.boxes.filter(({ id }) => id.startsWith('p:')).length,
    );
    expect(open.graph.lines.map(({ id }) => id)).toContain('message-0.4');
    expect(folded.graph.lines.map(({ id }) => id)).toContain('message-0.4');
  });

  it('keeps calls folded by default marked when shown, under the same name as their fold', () => {
    const open = drawn(priceFor.id, 'all');
    const band = open.graph.frames.find(({ id }) => id === 'fold:0.2:band');
    expect(band).toMatchObject({
      kind: 'folded',
      title: 'Folded by default · 2 calls',
    });
    // Its words a box over the lines: the way to fold the calls again.
    expect(
      open.graph.boxes.find(({ id }) => id === 'fold:0.2:band:title'),
    ).toMatchObject({
      shape: 'folded',
      lines: ['Folded by default · 2 calls'],
    });
    expect(open.layout.rects.get('fold:0.2:band')!.height).toBeGreaterThan(
      drawn(priceFor.id, new Set()).layout.rects.get('fold:0.2:band')!.height,
    );
  });

  it('tints the lifeline the sequence is read for, and quiets those only folded calls reach', () => {
    const open = drawn(priceFor.id, 'all');
    const lane = open.graph.frames.find(({ kind }) => kind === 'lane');
    expect(lane?.id).toBe(`lane:${read(priceFor.id).through}`);
    // Orders only Handle → Save reaches, a step off the way: quiet.
    expect(
      open.graph.boxes.filter(({ quiet }) => quiet).map(({ id }) => id),
    ).toEqual([`p:${repository.id}`]);
    // Every lifeline's box has its menu, a button on it.
    const lifelines = open.graph.boxes.filter(({ id }) => id.startsWith('p:'));
    expect(lifelines.length).toBeGreaterThan(0);
    expect(lifelines.every(({ menu }) => menu === true)).toBe(true);
    // A lifeline only a call folded by default reaches, shown: quiet.
    const call = (id: string, from: string, to: string, kept: boolean) => ({
      kind: 'call' as const,
      call: {
        id,
        from,
        to,
        callee: to,
        label: to,
        mark: null,
        through: false,
        kept,
      },
    });
    const { db } = sequenceDbOf(
      {
        lifelines: ['A', 'B', 'C'].map((id) => ({ id, name: id })),
        runs: [
          {
            entry: 'A',
            start: {
              id: '0.in',
              lane: 'A',
              callee: 'A',
              label: 'A',
              through: false,
            },
            items: [call('0.0', 'A', 'B', true), call('0.1', 'B', 'C', false)],
          },
        ],
        shown: 2,
        total: 2,
      },
      (id) => id,
      'B',
    );
    expect(db.getQuiet?.()).toEqual(['C']);
    expect(
      sequenceOf(db, measure)!
        .graph.boxes.filter(({ quiet }) => quiet)
        .map(({ id }) => id),
    ).toEqual(['p:C']);
  });

  it('moves a drawing to the next one: half way, half way there; what is new, half faded in', () => {
    const from = { ...drawn(priceFor.id, new Set()), fades: new Map() };
    const to = { ...drawn(priceFor.id, 'all'), fades: new Map() };
    const half = drawingBetween(from, to, 0.5);
    // Place → For, shown either way, below the fold that opens.
    const kept = 'message-0.5';
    const y = (drawing: Drawing) =>
      drawing.layout.lines.find(({ id }) => id === kept)!.points[0]!.y;
    expect(y(half)).toBeCloseTo((y(from) + y(to)) / 2);
    expect(half.fades.get('message-0.2')).toBeCloseTo(0.5);
    expect(half.fades.get('fold:0.2')).toBeCloseTo(0.5);
    expect(half.graph.boxes.map(({ id }) => id)).toContain('fold:0.2');
  });
});
