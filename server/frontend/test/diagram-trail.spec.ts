import { describe, expect, it } from 'bun:test';
import type { ExploredElement } from '../src/features/system-model/system-model-exploration';
import {
  moduleOfIn,
  stopNameOf,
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
});
