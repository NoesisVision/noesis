import { afterAll, beforeEach, describe, expect, it } from 'bun:test';
import {
  measuredOf,
  nodeOf,
} from '../src/features/system-model/ui/exploration/exploration-nodes';
import {
  type DiagramStep,
  recallSteps,
  rememberSteps,
  sliceDiagramId,
} from '../src/features/system-model/ui/exploration/exploration-steps';

/** The machine's storage, as a page has it, for the steps to be kept in. */
class MemoryStorage {
  /** How many characters it has room for. */
  private readonly room: number;
  constructor(room = Number.POSITIVE_INFINITY) {
    this.room = room;
  }
  private readonly items = new Map<string, string>();
  get length() {
    return this.items.size;
  }
  key(index: number) {
    return [...this.items.keys()][index] ?? null;
  }
  getItem(key: string) {
    return this.items.get(key) ?? null;
  }
  setItem(key: string, value: string) {
    const others = [...this.items]
      .filter(([each]) => each !== key)
      .reduce((sum, [, kept]) => sum + kept.length, 0);
    if (others + value.length > this.room) throw new Error('No room');
    this.items.set(key, value);
  }
  removeItem(key: string) {
    this.items.delete(key);
  }
}

const hadWindow = 'window' in globalThis;
const before: unknown = Reflect.get(globalThis, 'window');
let storage = new MemoryStorage();
beforeEach(() => {
  storage = new MemoryStorage();
  Reflect.set(globalThis, 'window', { localStorage: storage });
});
afterAll(() => {
  if (hadWindow) Reflect.set(globalThis, 'window', before);
  else Reflect.deleteProperty(globalThis, 'window');
});

const MODEL = '01a15509-0909-725f-8ab8-25ab23fc10d3';
const KEY = `noesis.systemModel.exploration.steps.${MODEL}`;

const ORDERS = 'module|shop.orders';
const ORDER = 'building_block|shop.orders.Order';
/** What the model holds: the steps keep only which of these each card is. */
const ELEMENTS = new Map(
  (
    [
      { id: ORDERS, kind: 'module', name: 'orders', container: null },
      { id: ORDER, kind: 'building_block', name: 'Order', container: ORDERS },
    ] as const
  ).map((each) => [each.id, { ...each, pattern: null }]),
);

const step: DiagramStep = {
  choice: { shown: new Set(), picks: { added: new Set(), removed: new Set() } },
  relations: new Set(['contains', 'state', 'input']),
  slotsHidden: { state: new Set(), signature: new Set() },
  nodes: [],
};

describe('the steps the diagram took, kept on the machine', () => {
  it('keeps the slots hidden on each card', () => {
    rememberSteps(MODEL, {
      list: [
        {
          ...step,
          slotsHidden: { state: new Set([ORDER]), signature: new Set(['b']) },
        },
      ],
      at: 0,
    });
    const hidden = recallSteps(MODEL, ELEMENTS)?.list[0]?.slotsHidden;
    expect([...(hidden?.state ?? [])]).toEqual([ORDER]);
    expect([...(hidden?.signature ?? [])]).toEqual(['b']);
  });

  it('places afresh steps kept while containment could be switched off', () => {
    rememberSteps(MODEL, {
      list: [step, { ...step, relations: new Set(['state']) }],
      at: 0,
    });
    expect(recallSteps(MODEL, ELEMENTS)).toBeNull();
  });

  it('keeps each step, and the one the diagram stands at', () => {
    rememberSteps(MODEL, {
      list: [step, { ...step, relations: new Set(['contains']) }],
      at: 1,
    });
    const recalled = recallSteps(MODEL, ELEMENTS);
    expect(recalled?.list.map(({ relations }) => [...relations])).toEqual([
      ['contains', 'state', 'input'],
      ['contains'],
    ]);
    expect(recalled?.at).toBe(1);
  });

  it('draws a card new to the canvas at the size it was placed at, its edges with it', () => {
    const node = measuredOf(
      nodeOf({
        element: { ...ELEMENTS.get(ORDERS)!, parent: null },
        holds: false,
        x: 10,
        y: 20,
        width: 180,
        height: 56,
      }),
    );
    expect(node.measured).toEqual({ width: 180, height: 56 });
    expect(node.handles?.map(({ type }) => type)).toEqual(['target', 'source']);
  });

  it('keeps where each card stands, not its element, and builds the card again from the model', () => {
    const orders = { ...ELEMENTS.get(ORDERS)!, parent: null };
    const order = { ...ELEMENTS.get(ORDER)!, parent: ORDERS };
    const gone = { ...order, id: 'building_block|shop.orders.Gone' };
    const nodes = [
      nodeOf({
        element: orders,
        holds: true,
        x: 10,
        y: 20,
        width: 400,
        height: 300,
      }),
      nodeOf({
        element: order,
        holds: false,
        x: 16,
        y: 60,
        width: 180,
        height: 56,
      }),
      nodeOf({
        element: gone,
        holds: false,
        x: 0,
        y: 0,
        width: 180,
        height: 56,
      }),
    ];
    rememberSteps(MODEL, { list: [{ ...step, nodes }], at: 0 });
    // Kept by id, place and size alone.
    const kept = storage.getItem(KEY)!;
    expect(kept).toContain(`"id":"${ORDER}"`);
    expect(kept).not.toContain('"name"');
    // Built again as they stood; one the model no longer holds is left out.
    const recalled = recallSteps(MODEL, ELEMENTS)?.list[0]?.nodes ?? [];
    expect(recalled.map(({ id }) => id)).toEqual([ORDERS, ORDER]);
    const [frame, card] = recalled;
    expect(frame).toMatchObject({
      position: { x: 10, y: 20 },
      width: 400,
      height: 300,
    });
    expect(frame?.data.placed.holds).toBe(true);
    expect(card).toMatchObject({
      position: { x: 16, y: 60 },
      parentId: ORDERS,
    });
    expect(card?.data.placed.element).toEqual(order);
  });

  it('reads a step kept while the layout still ran down or across', () => {
    storage.setItem(
      KEY,
      JSON.stringify({
        v: 5,
        savedAt: 1,
        at: 0,
        list: [
          {
            added: [ORDER],
            removed: [],
            bySlot: [],
            relations: ['contains'],
            direction: 'horizontal',
            nodes: [],
          },
        ],
      }),
    );
    expect([
      ...(recallSteps(MODEL, ELEMENTS)?.list[0]?.choice.picks.added ?? []),
    ]).toEqual([ORDER]);
  });

  it('keeps which types came by following a slot', () => {
    const slotted: DiagramStep = {
      ...step,
      choice: {
        shown: new Set(),
        picks: {
          added: new Set(['a', 'b']),
          removed: new Set(),
          bySlot: new Set(['b']),
        },
      },
    };
    rememberSteps(MODEL, { list: [slotted], at: 0 });
    expect([
      ...(recallSteps(MODEL, ELEMENTS)?.list[0]?.choice.picks.bySlot ?? []),
    ]).toEqual(['b']);
  });

  it('forgets steps kept while slots could be drawn as edges to cards of their types', () => {
    storage.setItem(
      KEY,
      JSON.stringify({
        v: 1,
        savedAt: 1,
        at: 0,
        list: [
          {
            added: [],
            removed: [],
            relations: ['contains', 'state'],
            direction: 'horizontal',
            nodes: [],
          },
        ],
      }),
    );
    expect(recallSteps(MODEL, ELEMENTS)).toBeNull();
  });

  it('lets go of a relation drawn no longer, and keeps the rest of the step', () => {
    rememberSteps(MODEL, { list: [step], at: 0 });
    storage.setItem(
      KEY,
      storage.getItem(KEY)!.replace('"contains"', '"contains","places"'),
    );
    expect([
      ...(recallSteps(MODEL, ELEMENTS)?.list[0]?.relations ?? []),
    ]).toEqual(['contains', 'state', 'input']);
  });

  describe('of a layer or a deployable unit', () => {
    const DOMAIN = sliceDiagramId(MODEL, 'layer|Domain');
    const picking = (id: string): DiagramStep => ({
      ...step,
      choice: {
        shown: new Set(),
        picks: { added: new Set([id]), removed: new Set() },
      },
    });
    const pickedIn = (diagramId: string) => [
      ...(recallSteps(diagramId, ELEMENTS)?.list[0]?.choice.picks.added ?? []),
    ];

    it('are its own, apart from the whole model’s', () => {
      rememberSteps(MODEL, { list: [picking(ORDERS)], at: 0 });
      rememberSteps(DOMAIN, { list: [picking(ORDER)], at: 0 });
      expect(pickedIn(MODEL)).toEqual([ORDERS]);
      expect(pickedIn(DOMAIN)).toEqual([ORDER]);
    });

    it('are kept with its model’s, however many the model has', () => {
      rememberSteps('older', { list: [step], at: 0 });
      rememberSteps(MODEL, { list: [step], at: 0 });
      const slices = 'a b c d e f g h'
        .split(' ')
        .map((name) => sliceDiagramId(MODEL, `layer|${name}`));
      for (const id of slices) rememberSteps(id, { list: [step], at: 0 });
      for (const id of ['older', MODEL, ...slices])
        expect(recallSteps(id, ELEMENTS)).not.toBeNull();
    });

    it('go with its model’s, once five other models were drawn since', () => {
      let clock = 0;
      const now = Date.now;
      Date.now = () => ++clock;
      rememberSteps(MODEL, { list: [step], at: 0 });
      rememberSteps(DOMAIN, { list: [step], at: 0 });
      for (const id of '12345') rememberSteps(id, { list: [step], at: 0 });
      Date.now = now;
      expect(recallSteps(MODEL, ELEMENTS)).toBeNull();
      expect(recallSteps(DOMAIN, ELEMENTS)).toBeNull();
      expect(recallSteps('1', ELEMENTS)).not.toBeNull();
    });

    it('make room for one another with how each stands still kept', () => {
      const one = JSON.stringify({ a: 1 }).length;
      rememberSteps(MODEL, { list: [step], at: 0 });
      const single = storage.getItem(KEY)!.length;
      storage = new MemoryStorage(single * 5 + one);
      Reflect.set(globalThis, 'window', { localStorage: storage });
      rememberSteps(MODEL, {
        list: [step, step, step, step, picking(ORDERS)],
        at: 4,
      });
      rememberSteps(DOMAIN, { list: [step, picking(ORDER)], at: 1 });
      expect(recallSteps(MODEL, ELEMENTS)?.list).toHaveLength(1);
      expect(pickedIn(MODEL)).toEqual([ORDERS]);
      expect(recallSteps(DOMAIN, ELEMENTS)?.list).toHaveLength(2);
    });
  });
});
