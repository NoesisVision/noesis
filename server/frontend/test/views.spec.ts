import { describe, expect, it } from 'bun:test';
import type { View, Views } from '#backend/app/views/views.ts';
import type { Slice } from '../src/features/system-model/exploration-slices';
import type { ExplorationGraph } from '../src/features/system-model/system-model-exploration';
import type { ExplorationNode } from '../src/features/system-model/ui/exploration/exploration-node';
import {
  type Places,
  placedFrom,
  placesOfNodes,
  samePlaces,
} from '../src/features/system-model/ui/views/view-places';
import { createSaver, eventsIn } from '../src/features/system-model/views.api';
import {
  freeName,
  NO_VIEWS,
  renamed,
  withoutView,
  withViewBack,
} from '../src/features/system-model/views.model';

const viewNamed = (name: string): View => ({
  id: `view|${name}`,
  name,
  by: 'user',
  holds: [],
  places: {},
});
const sliceOf = (view: View): Slice => ({
  ...view,
  kind: 'view',
  modelName: null,
});
const layer: Slice = {
  id: 'layer|Domain',
  kind: 'layer',
  name: 'Domain',
  modelName: 'Domain',
  by: 'model',
  holds: [],
};

describe('the views someone keeps', () => {
  const [one, two, last] = ['One', 'Two', 'Three'].map(viewNamed) as [
    View,
    View,
    View,
  ];
  const kept: Views = {
    ...NO_VIEWS,
    views: [one, two, last],
  };

  it('take one that is deleted back to where it stood', () => {
    const without = withoutView(kept, two.id);
    expect(without.views).toEqual([one, last]);
    expect(withViewBack(without, kept, two.id)).toEqual(kept);
  });

  it('keep a layer’s new name here, until it has its own again', () => {
    const changed = renamed(kept, layer, 'Core');
    expect(changed.names).toEqual({ [layer.id]: 'Core' });
    expect(
      renamed(changed, { ...layer, name: 'Core' }, 'Domain').names,
    ).toEqual({});
  });

  it('are named apart, whatever the letters’ case', () => {
    const slices = [one, two].map(sliceOf);
    expect(freeName('one', slices)).toBe('one 2');
    expect(freeName('Four', slices)).toBe('Four');
  });
});

describe('where the elements of a view stand', () => {
  const placed = (id: string, parent: string | null, x: number, y: number) =>
    ({
      id,
      position: { x, y },
      width: 100,
      height: 50,
      data: {
        placed: { element: { id, parent }, width: 100, height: 50 },
      },
    }) as unknown as ExplorationNode;
  const places: Places = {
    Sales: { x: 10, y: 20, width: 100, height: 50 },
    Order: { x: 15, y: 60, width: 100, height: 50 },
  };

  it('is kept on the canvas as a whole, whatever holds what', () => {
    expect(
      placesOfNodes([
        placed('Sales', null, 10, 20),
        placed('Order', 'Sales', 5, 40),
      ]),
    ).toEqual(places);
  });

  it('comes back as it was kept, each inside what holds it', () => {
    const graph = {
      elements: [
        { id: 'Sales', parent: null },
        { id: 'Order', parent: 'Sales' },
      ],
    } as unknown as ExplorationGraph;
    expect(
      placedFrom(graph, places).map(({ element, x, y, holds }) => [
        element.id,
        x,
        y,
        holds,
      ]),
    ).toEqual([
      ['Sales', 10, 20, true],
      ['Order', 5, 40, false],
    ]);
  });

  it('is the same when nothing moved by a whole pixel', () => {
    const nudged = { ...places, Order: { ...places.Order!, x: 15.4 } };
    expect(samePlaces(places, nudged)).toBe(true);
    expect(
      samePlaces(places, { ...places, Order: { ...places.Order!, x: 30 } }),
    ).toBe(false);
    expect(samePlaces(places, { Sales: places.Sales! })).toBe(false);
  });
});

describe('saving the views', () => {
  it('sends one at a time and, of those that wait, only the newest', async () => {
    const sent: number[] = [];
    const settled: boolean[] = [];
    let release = () => {};
    const saver = createSaver<number>(
      async (value) => {
        sent.push(value);
        if (value === 1)
          await new Promise<void>((done) => {
            release = done;
          });
        if (value === 3) throw new Error('refused');
      },
      (failed) => settled.push(failed),
    );
    saver.save(1);
    saver.save(2);
    saver.save(3);
    release();
    await saver.settled();
    saver.save(4);
    await saver.settled();
    expect(sent).toEqual([1, 3, 4]);
    expect(settled).toEqual([false, true, false]);
  });
});

describe('what the view agent answers', () => {
  it('is read event by event, however the bytes are cut', async () => {
    const bytes = new TextEncoder().encode(
      '\n{"kind":"text","text":"Zamówienie"}\n\n{"kind":"working","tool":null}\n',
    );
    const body = new ReadableStream<Uint8Array>({
      start(controller) {
        for (const byte of bytes) controller.enqueue(Uint8Array.of(byte));
        controller.close();
      },
    });
    const events = await Array.fromAsync(eventsIn(body));
    expect(events).toEqual([
      { kind: 'text', text: 'Zamówienie' },
      { kind: 'working', tool: null },
    ]);
  });
});
