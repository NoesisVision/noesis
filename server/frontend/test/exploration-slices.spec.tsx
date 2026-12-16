import { describe, expect, it } from 'bun:test';
import { renderToStaticMarkup } from 'react-dom/server';
import type { SystemModel } from '#backend/app/system-model/system-model.ts';
import { slicesOf } from '../src/features/system-model/exploration-slices';
import { systemModelSearch } from '../src/features/system-model/system-model.model';
import { SliceSwitch } from '../src/features/system-model/ui/exploration/slice-switch';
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
  const slices = slicesOf(model);

  it('are its layers, then its deployable units, without one that holds nothing', () => {
    expect(slices.map(({ kind, name }) => [kind, name])).toEqual([
      ['layer', 'Domain'],
      ['deployable_unit', 'Shop.Api'],
    ]);
  });

  const heldBy = (at: number) =>
    [...(slices[at]?.holds.picks.added ?? [])].sort();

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

  it('are offered after the whole model, the one shown checked', () => {
    const html = renderToStaticMarkup(
      <MantineProvider>
        <SliceSwitch
          slices={slices}
          slice="layer|Domain"
          onSlice={() => {}}
          focused={false}
          expanded
          onExpanded={() => {}}
        />
      </MantineProvider>,
    );
    const values = [...html.matchAll(/<input[^>]*value="([^"]+)"/g)];
    expect(values.map(([, value]) => value)).toEqual([
      'all',
      'layer|Domain',
      'deployable_unit|Shop.Api',
    ]);
    const checked = values.filter(([input]) => input.includes('checked'));
    expect(checked.map(([, value]) => value)).toEqual(['layer|Domain']);
  });

  it('are folded behind the layers’ icon until asked for', () => {
    const drawn = (expanded: boolean) =>
      renderToStaticMarkup(
        <MantineProvider>
          <SliceSwitch
            slices={slices}
            slice={null}
            onSlice={() => {}}
            focused={false}
            expanded={expanded}
            onExpanded={() => {}}
          />
        </MantineProvider>,
      );
    const folded = drawn(false);
    expect(folded).toMatch(/aria-label="Show layers" aria-expanded="false"/);
    expect(folded).toContain('tabler-icon-stack-2');
    expect(folded).toContain(' inert=""');
    const open = drawn(true);
    expect(open).toMatch(/aria-label="Collapse layers" aria-expanded="true"/);
    expect(open).not.toContain(' inert=""');
  });

  it('are named in the address, the whole model by none', () => {
    expect(systemModelSearch({ slice: 'layer|Domain' }).slice).toBe(
      'layer|Domain',
    );
    expect(systemModelSearch({}).slice).toBeUndefined();
  });
});
