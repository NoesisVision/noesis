import { describe, expect, it } from 'bun:test';
import {
  type ArchitectureOutline,
  type Hexagon,
  moduleChangeOf,
} from '../src/features/design-docs/architecture-outline';
import { withChanges } from '../src/features/design-docs/module-architecture';

const hexagon = (id: string) => ({
  module: { id, name: id },
  drivingPorts: [],
  applicationServices: [],
  domainCore: [],
  drivenPorts: [],
  exposed: [],
});

describe('the changes on a module’s architecture', () => {
  it('marks what the design changes and leaves the rest unchanged', () => {
    const block = (id: string) => ({ id, name: id, change: 'added' });
    const outline = {
      hexagons: [
        {
          ...hexagon('module|Sales.Orders'),
          drivingPorts: [{ behavior: block('behavior|Sales.Orders.S.Cancel') }],
          applicationServices: [block('building_block|Sales.Orders.S')],
          domainCore: [block('building_block|Sales.Orders.Order')],
          drivenPorts: [block('building_block|Sales.Orders.Repository')],
        },
      ],
      unplaced: [],
      checks: [],
      needsAtPorts: [],
    } as unknown as ArchitectureOutline;
    const [marked] = withChanges(
      outline,
      new Map([
        ['behavior|Sales.Orders.S.Cancel', 'added'],
        ['building_block|Sales.Orders.S', 'modified'],
      ]),
    ).hexagons;
    expect(marked?.drivingPorts[0]?.behavior.change).toBe('added');
    expect(marked?.applicationServices[0]?.change).toBe('modified');
    expect(marked?.domainCore[0]?.change).toBe('unchanged');
    expect(marked?.drivenPorts[0]?.change).toBe('unchanged');
  });
});

describe('what a module’s change is', () => {
  const block = (change: string) => ({ id: change, name: change, change });
  const holding = (change: string, own?: string) =>
    ({
      ...hexagon('module|Sales.Orders'),
      module: { id: 'module|Sales.Orders', name: 'Orders', change: own },
      domainCore: [block(change)],
    }) as unknown as Hexagon;

  it('is modified when the design changes anything in it', () => {
    expect(moduleChangeOf(holding('added'))).toBe('modified');
  });

  it('is unchanged when nothing in it changes', () => {
    expect(moduleChangeOf(holding('unchanged'))).toBe('unchanged');
  });

  it('is its own change when the design names one', () => {
    expect(moduleChangeOf(holding('added', 'added'))).toBe('added');
  });
});
