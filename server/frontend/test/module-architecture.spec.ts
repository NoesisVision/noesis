import { describe, expect, it } from 'bun:test';
import type { ArchitectureOutline } from '../src/features/design-docs/architecture-outline';
import { moduleArchitectureOf } from '../src/features/design-docs/module-architecture';

const hexagon = (id: string) => ({
  module: { id, name: id },
  drivingPorts: [],
  applicationServices: [],
  domainCore: [],
  drivenPorts: [],
  exposed: [],
});

describe('the architecture of one module', () => {
  it('keeps the module and those inside it, and the checks and needs about them', () => {
    const outline = {
      hexagons: [
        hexagon('module|Sales.Orders'),
        hexagon('module|Sales.Orders.Prices'),
        hexagon('module|Sales.OrdersArchive'),
      ],
      unplaced: [{}],
      checks: [
        { id: 'a', elementIds: ['building_block|Sales.Orders.Order'] },
        { id: 'b', elementIds: ['building_block|Sales.OrdersArchive.Old'] },
      ],
      needsAtPorts: [],
    } as unknown as ArchitectureOutline;
    const kept = moduleArchitectureOf(outline, 'module|Sales.Orders');
    expect(kept.hexagons.map(({ module }) => String(module.id))).toEqual([
      'module|Sales.Orders',
      'module|Sales.Orders.Prices',
    ]);
    expect(kept.checks.map(({ id }) => id)).toEqual(['a']);
    expect(kept.unplaced).toEqual([]);
  });
});
