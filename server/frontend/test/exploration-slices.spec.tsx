import { describe, expect, it } from 'bun:test';
import type { ComponentProps } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import type { SystemModel } from '#backend/app/system-model/system-model.ts';
import { slicesOf } from '../src/features/system-model/exploration-slices';
import { systemModelSearch } from '../src/features/system-model/system-model.model';
import { SlicesBox } from '../src/features/system-model/ui/views/slices-box';
import { NO_VIEWS } from '../src/features/system-model/views.model';
import { MantineProvider } from '../src/shared/design-system/provider';

const contains = (kind: string, from: string, to: string) => ({
  kind,
  from,
  to,
});
const model = {
  layers: [
    { id: 'layer|Domain', name: 'Domain' },
    { id: 'layer|Empty', name: 'Empty' },
  ],
  deployableUnits: [{ id: 'deployable_unit|Shop.Api', name: 'Shop.Api' }],
  relations: [
    contains('module_contains_module', 'module|shop', 'module|shop.orders'),
    contains('module_contains_module', 'module|shop', 'module|shop.payments'),
    contains('module_contains_block', 'module|shop.orders', 'block|Order'),
    contains('module_contains_block', 'module|shop.orders', 'block|SqlOrders'),
    contains('module_contains_block', 'module|shop.payments', 'block|Payment'),
    contains('exposes', 'block|Order', 'behavior|Order.place'),
    contains('layer_contains_block', 'layer|Domain', 'block|Order'),
    contains(
      'unit_contains_module',
      'deployable_unit|Shop.Api',
      'module|shop.orders',
    ),
    contains('unit_contains_module', 'deployable_unit|Shop.Api', 'module|shop'),
  ],
} as unknown as SystemModel;

describe('the slices of a system model', () => {
  const slices = slicesOf(model, NO_VIEWS);

  it('are its layers, then its deployable units, without one that holds nothing', () => {
    expect(slices.map(({ kind, name }) => [kind, name])).toEqual([
      ['layer', 'Domain'],
      ['deployable_unit', 'Shop.Api'],
    ]);
  });

  const heldBy = (at: number) =>
    (slices[at]?.holds ?? []).toSorted((a, b) => (a < b ? -1 : 1));

  it('hold a layer’s blocks, their behaviors and the modules round them, and nothing beside', () => {
    expect(heldBy(0)).toEqual([
      'behavior|Order.place',
      'block|Order',
      'module|shop',
      'module|shop.orders',
    ]);
  });

  it('hold what is in a unit’s modules, not another module of their parent', () => {
    expect(heldBy(1)).toEqual([
      'behavior|Order.place',
      'block|Order',
      'block|SqlOrders',
      'module|shop',
      'module|shop.orders',
    ]);
  });

  it('are followed by the views made here, and take the names given here', () => {
    const named = slicesOf(model, {
      views: [
        {
          id: 'view|1',
          name: 'Orders',
          by: 'agent',
          holds: ['block|Order'],
          places: {},
        },
      ],
      names: { 'layer|Domain': 'Core' },
    });
    expect(
      named.map(({ kind, name, modelName, by }) => [kind, name, modelName, by]),
    ).toEqual([
      ['layer', 'Core', 'Domain', 'model'],
      ['deployable_unit', 'Shop.Api', 'Shop.Api', 'model'],
      ['view', 'Orders', null, 'agent'],
    ]);
  });

  it('are named in the address, the whole model by none', () => {
    expect(systemModelSearch({ slice: 'layer|Domain' }).slice).toBe(
      'layer|Domain',
    );
    expect(systemModelSearch({}).slice).toBeUndefined();
  });
});

describe('the box of layers and views', () => {
  const slices = slicesOf(model, {
    names: {},
    views: ['Orders', 'Payments'].map((name) => ({
      id: `view|${name}`,
      name,
      by: 'user' as const,
      holds: ['block|Order'],
      places: {},
    })),
  });
  const drawn = (props: Partial<ComponentProps<typeof SlicesBox>> = {}) =>
    renderToStaticMarkup(
      <MantineProvider>
        <SlicesBox
          slices={slices}
          viewsOf="system-model"
          open={null}
          expanded
          editing={null}
          focusOpen={false}
          onExpanded={() => {}}
          onOpen={() => {}}
          onNew={() => {}}
          onEdit={() => {}}
          onRename={() => {}}
          onDelete={() => {}}
          {...props}
        />
      </MantineProvider>,
    );
  const rowsIn = (html: string) =>
    [...html.matchAll(/<button[^>]*data-slice[^>]*>(.*?)<\/button>/g)].map(
      ([row, inside]) => ({
        name: inside!.replace(/<svg.*?<\/svg>/g, '').replace(/<[^>]+>/g, ''),
        isCurrent: row.includes('aria-current="true"'),
      }),
    );

  it('lists the whole model, its layers and units, then the views, the open one marked', () => {
    const html = drawn({ open: 'layer|Domain' });
    expect(rowsIn(html).map(({ name }) => name)).toEqual([
      'Main',
      'Domain',
      'Shop.Api',
      'Orders',
      'Payments',
      'New view',
    ]);
    expect(
      rowsIn(html).flatMap(({ name, isCurrent }) => (isCurrent ? name : [])),
    ).toEqual(['Domain']);
    expect(html).not.toContain('Bring to front');
  });

  it('names whose views they are, the system model’s or the design doc’s', () => {
    expect(drawn()).toMatch(/<h3[^>]*>System model views<\/h3>/);
    expect(drawn({ viewsOf: 'design-doc' })).toMatch(
      /<h3[^>]*>Design doc views<\/h3>/,
    );
  });

  it('folds behind the layers’ icon, saying what is shown', () => {
    const folded = drawn({ expanded: false, open: 'view|Orders' });
    expect(folded).toMatch(
      /aria-label="Show layers and views \(Orders shown\)" aria-expanded="false"/,
    );
    expect(folded).toContain(' inert=""');
    expect(drawn()).not.toContain(' inert=""');
  });
});
