import { describe, expect, it } from 'bun:test';
import type { ExploredElement } from '../src/features/system-model/system-model-exploration';
import {
  moduleOfIn,
  moveOn,
  stepOn,
  stepTo,
  stopFor,
  stopNameOf,
  stopOf,
  trailFrom,
} from '../src/features/system-model/ui/exploration/diagram-trail';

const element = (
  id: string,
  kind: string,
  container: string | null,
): [string, ExploredElement] => [
  id,
  {
    id,
    kind,
    name: id.slice(id.lastIndexOf('.') + 1),
    pattern: null,
    container,
  } as ExploredElement,
];

const NOWHERE = {
  sequenced: () => false,
  moduleOf: () => null,
  rootOf: () => null,
  flowed: () => false,
  contractOf: () => null,
};

const elements = new Map([
  element('module|Sales', 'module', null),
  element('module|Sales.Orders', 'module', 'module|Sales'),
  element(
    'building_block|Sales.Orders.Order',
    'building_block',
    'module|Sales.Orders',
  ),
  element(
    'behavior|Sales.Orders.Order.Cancel',
    'behavior',
    'building_block|Sales.Orders.Order',
  ),
]);

describe('the trail through the diagrams', () => {
  it('shows the architecture of the closest module of an element', () => {
    expect(moduleOfIn(elements, 'behavior|Sales.Orders.Order.Cancel')).toBe(
      'module|Sales.Orders',
    );
  });

  it('shows a module’s own architecture', () => {
    expect(moduleOfIn(elements, 'module|Sales')).toBe('module|Sales');
  });

  it('names no module for an element outside any', () => {
    expect(moduleOfIn(elements, 'actor|Client')).toBeNull();
  });

  it('says where the back button goes', () => {
    expect(
      stopNameOf({ kind: 'relations', id: 'module|Sales.Orders' }, elements),
    ).toBe('the relations of Orders');
  });

  it('goes back and forward along the trail', () => {
    const started = trailFrom({ kind: 'relations', id: 'a' });
    const on = stepOn(started, { kind: 'architecture', id: 'b' });
    const back = stepTo(on, 0);
    expect(stopOf(back)).toEqual({ kind: 'relations', id: 'a' });
    expect(stopOf(stepTo(back, 1))).toEqual({ kind: 'architecture', id: 'b' });
  });

  it('drops the stops ahead when a new one is taken from an earlier stop', () => {
    const on = stepOn(trailFrom({ kind: 'relations', id: 'a' }), {
      kind: 'architecture',
      id: 'b',
    });
    const turned = stepOn(stepTo(on, 0), { kind: 'sequence', id: 'a' });
    expect(turned.stops.map(({ kind }) => kind)).toEqual([
      'relations',
      'sequence',
    ]);
  });

  it('adds no stop for the diagram already shown', () => {
    const started = trailFrom({ kind: 'relations', id: 'a' });
    expect(stepOn(started, { kind: 'relations', id: 'a' })).toBe(started);
  });

  it('changes the stop shown when a module is picked, adding none', () => {
    const moved = moveOn(trailFrom({ kind: 'architecture', id: 'a' }), 'b');
    expect(moved.stops).toEqual([{ kind: 'architecture', id: 'b' }]);
  });

  it('shows the boundary of the aggregate an element is in, and keeps the element', () => {
    const held = {
      ...NOWHERE,
      rootOf: (id: string) => (id === 'money' ? 'order' : null),
    };
    expect(stopFor('boundary', 'money', held)).toEqual({
      kind: 'boundary',
      id: 'order',
      from: 'money',
    });
    expect(stopFor('boundary', 'clock', held)).toBeNull();
  });

  it('keeps the element a boundary was opened on when another aggregate is picked', () => {
    const moved = moveOn(
      trailFrom({ kind: 'boundary', id: 'order', from: 'money' }),
      'invoice',
    );
    expect(stopOf(moved)).toEqual({
      kind: 'boundary',
      id: 'invoice',
      from: 'money',
    });
  });

  it('shows the message flow of what handles messages, as itself', () => {
    const flowed = { ...NOWHERE, flowed: (id: string) => id === 'place' };
    expect(stopFor('flow', 'place', flowed)).toEqual({
      kind: 'flow',
      id: 'place',
    });
    expect(stopFor('flow', 'money', flowed)).toBeNull();
  });

  it('shows the variants of the contract an element fulfils, and keeps the element', () => {
    const fulfilled = {
      ...NOWHERE,
      contractOf: (id: string) => (id === 'three-for-two' ? 'offer' : null),
    };
    expect(stopFor('variants', 'three-for-two', fulfilled)).toEqual({
      kind: 'variants',
      id: 'offer',
      from: 'three-for-two',
    });
    expect(stopFor('variants', 'money', fulfilled)).toBeNull();
  });

  it('says whose boundary a stop shows', () => {
    expect(
      stopNameOf(
        { kind: 'boundary', id: 'building_block|Sales.Orders.Order' },
        elements,
      ),
    ).toBe('the boundary of Order');
  });

  it('says a new picture in its own words', () => {
    const id = 'building_block|Sales.Orders.Order';
    expect(stopNameOf({ kind: 'flow', id }, elements)).toBe(
      'the message flow of Order',
    );
    expect(stopNameOf({ kind: 'variants', id }, elements)).toBe(
      'the variants of Order',
    );
  });
});
