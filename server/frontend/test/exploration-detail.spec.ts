import { describe, expect, it } from 'bun:test';
import {
  detailAt,
  graphInDetail,
  isFarthest,
  steppingBackOf,
} from '../src/features/system-model/system-model-exploration';
import { drawingOf, element, relation } from './drawn-graph';

const graph = drawingOf(
  [
    element('module', 'sales'),
    element('module', 'orders', 'sales'),
    element('building_block', 'Order', 'orders'),
    element('behavior', 'place', 'Order'),
    element('building_block', 'Catalog', 'sales'),
    element('module', 'payments'),
    element('building_block', 'Payments', 'payments'),
    element('behavior', 'pay', 'Payments'),
    element('actor', 'Clerk'),
    element('building_block', 'Loose'),
    element('behavior', 'run', 'Loose'),
    element('behavior', 'alone'),
  ],
  [
    relation('invokes', 'place', 'pay'),
    relation('invokes', 'place', 'run'),
    relation('state', 'Order', 'Payments'),
    relation('state', 'Order', 'Payments'),
    relation('state', 'Order', 'Catalog'),
    relation('extends', 'Catalog', 'Payments'),
    relation('actorInvokes', 'Clerk', 'alone'),
  ],
);
const lines = (detail: Parameters<typeof graphInDetail>[1]) =>
  graphInDetail(graph, detail).relations.map(({ id }) => id);

describe('how much of the diagram is read from how far off', () => {
  it('reads all of it close up, less below half, modules alone below a quarter', () => {
    expect([1, 0.5, 0.49, 0.25, 0.24, 0.1].map(detailAt)).toEqual([
      'all',
      'all',
      'blocks',
      'blocks',
      'modules',
      'modules',
    ]);
  });

  it('is farthest off below fifteen hundredths, still reading modules alone', () => {
    expect([0.5, 0.25, 0.15, 0.14, 0.1].map(isFarthest)).toEqual([
      false,
      false,
      false,
      true,
      true,
    ]);
    expect(detailAt(0.14)).toBe('modules');
  });

  it('leaves all of it as it is drawn, close up', () => {
    const all = graphInDetail(graph, 'all');
    expect(all.steppedBack.size).toBe(0);
    expect(all.hollow.size).toBe(0);
    expect(all.relations).toBe(graph.relations);
  });

  it('steps the behaviors drawn inside a frame back first, not one standing alone', () => {
    const { steppedBack, hollow } = graphInDetail(graph, 'blocks');
    expect([...steppedBack].sort()).toEqual(['pay', 'place', 'run']);
    expect([...hollow].sort()).toEqual(['Loose', 'Order', 'Payments']);
  });

  it('then all a module holds but the modules inside it', () => {
    const { steppedBack, hollow } = graphInDetail(graph, 'modules');
    expect([...steppedBack].sort()).toEqual([
      'Catalog',
      'Order',
      'Payments',
      'pay',
      'place',
      'run',
    ]);
    expect(hollow.has('sales')).toBeFalse();
    expect(['orders', 'payments'].every((id) => hollow.has(id))).toBeTrue();
    expect(
      ['Clerk', 'Loose', 'alone'].some((id) => steppedBack.has(id)),
    ).toBeFalse();
  });

  it('runs a stepped-back behavior’s relations from its block, and leaves the blocks’ own', () => {
    expect(lines('blocks')).toEqual([
      'invokes:Order->Payments',
      'invokes:Order->Loose',
      'state:Order->Payments',
      'state:Order->Catalog',
      'extends:Catalog->Payments',
      'actorInvokes:Clerk->alone',
    ]);
  });

  it('runs every relation between modules once they alone are left, once a kind', () => {
    expect(lines('modules')).toEqual([
      'invokes:orders->payments',
      'invokes:orders->Loose',
      'state:orders->payments',
      'extends:sales->payments',
      'actorInvokes:Clerk->alone',
    ]);
  });

  it('says once from how far off each card steps back, whatever the zoom', () => {
    const { steppedBackFrom, hollowFrom } = steppingBackOf(graph);
    expect(steppedBackFrom.get('place')).toBe('blocks');
    expect(steppedBackFrom.get('Order')).toBe('modules');
    expect(steppedBackFrom.has('sales')).toBeFalse();
    expect(hollowFrom.get('Order')).toBe('blocks');
    expect(hollowFrom.get('orders')).toBe('modules');
    expect(hollowFrom.has('sales')).toBeFalse();
  });
});
