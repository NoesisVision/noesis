import { describe, expect, it } from 'bun:test';
import {
  bundlesOf,
  type DrawnElement,
  type DrawnRelation,
  type ExplorationGraph,
  graphInDetail,
  sidesOf,
} from '../src/features/system-model/system-model-exploration';

const element = (
  kind: DrawnElement['kind'],
  id: string,
  parent: string | null = null,
) => ({ id, kind, name: id, pattern: null, container: parent, parent });
const relation = (
  kind: DrawnRelation['kind'],
  source: string,
  target: string,
): DrawnRelation => ({
  id: `${kind}:${source}->${target}`,
  kind,
  source,
  target,
});

/*
 *   sales ─ orders ─ Order ─ place        payments ─ Payments ─ pay
 *         ├ pricing ─ Price ─ of          Clerk (an actor, in no module)
 *         └ Catalog                       Loose ─ run (a block in no module)
 */
const graph: ExplorationGraph = {
  elements: [
    element('module', 'sales'),
    element('module', 'orders', 'sales'),
    element('building_block', 'Order', 'orders'),
    element('behavior', 'place', 'Order'),
    element('building_block', 'Basket', 'orders'),
    element('module', 'pricing', 'sales'),
    element('building_block', 'Price', 'pricing'),
    element('behavior', 'of', 'Price'),
    element('building_block', 'Catalog', 'sales'),
    element('module', 'payments'),
    element('building_block', 'Payments', 'payments'),
    element('behavior', 'pay', 'Payments'),
    element('actor', 'Clerk'),
    element('building_block', 'Loose'),
    element('behavior', 'run', 'Loose'),
    element('behavior', 'alone'),
  ],
  relations: [
    relation('invokes', 'place', 'pay'),
    relation('invokes', 'place', 'of'),
    relation('collaborator', 'Order', 'Price'),
    relation('invokes', 'of', 'place'),
    relation('collaborator', 'Order', 'Catalog'),
    relation('collaborator', 'Order', 'Basket'),
    relation('invokes', 'place', 'run'),
    relation('performs', 'Clerk', 'alone'),
  ],
  badges: new Map(),
  folded: new Set(),
  noOutput: new Set(),
  parentless: new Set(),
};
const bundled = (detail: Parameters<typeof graphInDetail>[1]) =>
  bundlesOf(graph, graphInDetail(graph, detail));
const summary = (detail: Parameters<typeof graphInDetail>[1]) =>
  bundled(detail).bundles.map(({ ends, counts }) => [
    ends.join(' ~ '),
    counts.map(({ kind, count }) => `${count} ${kind}`).join(', '),
  ]);

describe('relations across a module border, gathered into bundles', () => {
  it('draws a relation inside one module card to card', () => {
    expect(bundled('all').relations.map(({ id }) => id)).toEqual([
      'collaborator:Order->Basket',
      'performs:Clerk->alone',
    ]);
  });

  it('gathers each pair of modules once, either way round, counted by kind', () => {
    expect(summary('all')).toEqual([
      ['sales ~ payments', '1 invokes'],
      ['orders ~ pricing', '1 collaborator, 2 invokes'],
      ['orders ~ Catalog', '1 collaborator'],
      ['sales ~ Loose', '1 invokes'],
    ]);
  });

  it('keeps the relations it carries, each between its own cards', () => {
    const [, pair] = bundled('all').bundles;
    expect(pair?.relations.map(({ id }) => id)).toEqual([
      'invokes:place->of',
      'collaborator:Order->Price',
      'invokes:of->place',
    ]);
  });

  it('is the same bundle from further off, a block beside a module stepping back into it', () => {
    expect(summary('blocks')).toEqual(summary('all'));
    expect(summary('modules')).toEqual([
      ['sales ~ payments', '1 invokes'],
      ['orders ~ pricing', '1 collaborator, 2 invokes'],
      ['sales ~ Loose', '1 invokes'],
    ]);
  });

  it('draws no relation across a border card to card from any distance', () => {
    for (const detail of ['all', 'blocks', 'modules'] as const)
      expect(
        bundled(detail).relations.filter(({ id }) => id.startsWith('invokes')),
      ).toEqual([]);
  });
});

describe('sidesOf', () => {
  it('draws each end once, however many relations it has', () => {
    expect(
      sidesOf([
        relation('invokes', 'a', 'x'),
        relation('invokes', 'a', 'y'),
        relation('invokes', 'b', 'y'),
      ]),
    ).toEqual({ sources: ['a', 'b'], targets: ['x', 'y'] });
  });

  it('stands what is joined level, so its lines do not cross', () => {
    const { sources, targets } = sidesOf([
      relation('invokes', 'a', 'x'),
      relation('invokes', 'b', 'y'),
      relation('invokes', 'c', 'x'),
    ]);
    expect(targets).toEqual(['x', 'y']);
    expect(sources).toEqual(['a', 'c', 'b']);
  });
});
