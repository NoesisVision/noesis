import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { SystemModelsFileRepository } from '#backend/adapters/out/store/system-models.repository';
import type { ChangeId } from '#backend/app/changes/change-id';
import type { DesignDocumentInput } from '#backend/app/design-docs/design-doc';
import { DesignDocId } from '#backend/app/design-docs/design-doc-id';
import {
  type DesignedDependency,
  designedDependenciesOf,
} from '#backend/app/design-docs/designed-dependency';
import { dependenciesOf } from '#backend/app/system-model/dependencies';
import { invokes, modelOf, pathOf, state } from '../support/system-model-of';
import { type TestNoesis, testNoesis } from './test-noesis';

const ORDER = 'building_block|sales.orders.Order';
const PRICE = 'building_block|sales.pricing.Price';
const CLIENT = 'building_block|sales.clients.Client';
const PLACE = 'behavior|sales.orders.Order.place';
const PRICE_OF = 'behavior|sales.pricing.Price.of';
const RATE = 'behavior|sales.clients.Client.rate';

const scan = modelOf(
  [ORDER, PRICE, CLIENT],
  [PLACE, PRICE_OF, RATE],
  [invokes(PLACE, PRICE_OF)],
);

/** Each dependency between modules as `from -> to: status`. */
const modulesOf = (dependencies: DesignedDependency[]) =>
  dependencies
    .filter(({ kind }) => kind === 'module_depends_on_module')
    .map(
      ({ from, to, status }) => `${pathOf(from)} -> ${pathOf(to)}: ${status}`,
    );

describe('The dependencies of a design, against the scan', () => {
  it('marks each as added, kept or removed', () => {
    const before = dependenciesOf(scan);
    const after = dependenciesOf(
      modelOf(
        [ORDER, PRICE, CLIENT],
        [PLACE, PRICE_OF, RATE],
        [invokes(PLACE, RATE)],
      ),
    );
    expect(modulesOf(designedDependenciesOf(before, after))).toEqual([
      'sales.orders -> sales.clients: added',
      'sales.orders -> sales.pricing: removed',
    ]);
  });

  it('keeps what both give, with the design’s evidence', () => {
    const before = dependenciesOf(scan);
    const after = dependenciesOf(
      modelOf(
        [ORDER, PRICE, CLIENT],
        [PLACE, PRICE_OF, RATE],
        [invokes(PLACE, PRICE_OF), state(ORDER, PRICE)],
      ),
    );
    const [first] = designedDependenciesOf(before, after);
    expect(first).toMatchObject({
      kind: 'building_block_depends_on_building_block',
      from: ORDER,
      to: PRICE,
      status: 'kept',
    });
    expect(first?.via).toHaveLength(2);
  });
});

describe('Finding the dependencies of a design', () => {
  const CHANGE = '2026-01-01-pricing';
  const ID = DesignDocId.parse('2026-12-15-rated-orders');
  let t: TestNoesis;
  let change: ChangeId;

  const design = (content: Partial<DesignDocumentInput>) =>
    t.writeDesignDoc(change, {
      id: ID,
      name: 'Rated orders',
      description: '',
      ...content,
    });

  beforeEach(async () => {
    t = await testNoesis();
    change = await t.writeChange(CHANGE);
  });

  afterEach(() => t.cleanup());

  it('compares the design done with the newest scan', async () => {
    await new SystemModelsFileRepository(t.noesis).save(scan);
    await design({
      relations: {
        added: [{ kind: 'behavior_invokes_behavior', from: PLACE, to: RATE }],
        removed: [
          { kind: 'behavior_invokes_behavior', from: PLACE, to: PRICE_OF },
        ],
      } as DesignDocumentInput['relations'],
    });

    const dependencies = await t.findDesignDocDependencies.handle({
      change,
      id: ID,
    });

    expect(modulesOf(dependencies)).toEqual([
      'sales.orders -> sales.clients: added',
      'sales.orders -> sales.pricing: removed',
    ]);
  });

  it('takes away the dependencies of what the design removes', async () => {
    await new SystemModelsFileRepository(t.noesis).save(scan);
    await design({ buildingBlocks: { removed: [PRICE] } });

    const dependencies = await t.findDesignDocDependencies.handle({
      change,
      id: ID,
    });

    expect(dependencies.map(({ status }) => status)).toEqual([
      'removed',
      'removed',
    ]);
  });

  it('marks every dependency added before the first scan', async () => {
    await design({
      buildingBlocks: {
        added: [
          { id: ORDER, type: { value: 'aggregate' } },
          { id: PRICE, type: { value: 'value_object' } },
        ],
      },
      relations: {
        added: [
          {
            kind: 'has_state',
            from: ORDER,
            name: 'price',
            to: { value: PRICE },
            cardinality: { value: '1' },
          },
        ],
      },
    } as Partial<DesignDocumentInput>);

    const dependencies = await t.findDesignDocDependencies.handle({
      change,
      id: ID,
    });

    expect(modulesOf(dependencies)).toEqual([
      'sales.orders -> sales.pricing: added',
    ]);
    expect(dependencies.every(({ status }) => status === 'added')).toBe(true);
  });

  it('applies the design to the newest scan for the page to draw', async () => {
    await new SystemModelsFileRepository(t.noesis).save(scan);
    await design({ buildingBlocks: { removed: [PRICE] } });

    const overlay = await t.findDesignDocOverlay.handle({ change, id: ID });

    expect(overlay.changes).toEqual({ [PRICE]: 'removed' });
    expect(overlay.designed).toEqual([PRICE]);
    expect(overlay.model.buildingBlocks).toHaveLength(3);
  });
});
