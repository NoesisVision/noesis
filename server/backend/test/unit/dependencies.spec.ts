import { describe, expect, it } from 'bun:test';
import { BuildingBlockId, ModuleId } from '#backend/app/element-id';
import {
  type Dependency,
  dependenciesOf,
} from '#backend/app/system-model/dependencies';
import {
  extending,
  input,
  invokes,
  modelOf,
  output,
  pathOf,
  state,
} from '../support/system-model-of';

const pairsOf = (
  dependencies: Dependency[],
  kind: Dependency['kind'],
): string[] =>
  dependencies
    .filter((dependency) => dependency.kind === kind)
    .map(({ from, to }) => `${pathOf(from)} -> ${pathOf(to)}`);
const buildingBlockPairs = (dependencies: Dependency[]) =>
  pairsOf(dependencies, 'building_block_depends_on_building_block');
const modulePairs = (dependencies: Dependency[]) =>
  pairsOf(dependencies, 'module_depends_on_module');

const ORDER = BuildingBlockId.parse('building_block|sales.orders.Order');
const ORDER_LINE = BuildingBlockId.parse(
  'building_block|sales.orders.OrderLine',
);
const PRICE = BuildingBlockId.parse('building_block|sales.pricing.Price');
const INVOICE = BuildingBlockId.parse(
  'building_block|billing.invoices.Invoice',
);
const CLIENT = BuildingBlockId.parse('building_block|sales.Client');
const PLACE = 'behavior|sales.orders.Order.place';
const ADD_LINE = 'behavior|sales.orders.Order.addLine';
const PRICE_OF = 'behavior|sales.pricing.Price.of';
const ISSUE = 'behavior|billing.invoices.Invoice.issue';

describe('A building block depends on another', () => {
  it('when it holds state typed by it', () => {
    const model = modelOf([ORDER, PRICE], [], [state(ORDER, PRICE)]);
    expect(dependenciesOf(model)).toContainEqual({
      kind: 'building_block_depends_on_building_block',
      from: ORDER,
      to: PRICE,
      via: [`has_state|${ORDER}|#Price`],
    });
  });

  it('never when the state is typed by a primitive', () => {
    const model = modelOf([ORDER], [], [state(ORDER, 'primitive|string', 'n')]);
    expect(dependenciesOf(model)).toEqual([]);
  });

  it('when one of its behaviors calls one of the other’s', () => {
    const model = modelOf(
      [ORDER, PRICE],
      [PLACE, PRICE_OF],
      [invokes(PLACE, PRICE_OF)],
    );
    expect(dependenciesOf(model)).toContainEqual({
      kind: 'building_block_depends_on_building_block',
      from: ORDER,
      to: PRICE,
      via: [`behavior_invokes_behavior|${PLACE}|${PRICE_OF}`],
    });
  });

  it('never on itself, through a call between its own behaviors', () => {
    const model = modelOf(
      [ORDER],
      [PLACE, ADD_LINE],
      [invokes(PLACE, ADD_LINE)],
    );
    expect(dependenciesOf(model)).toEqual([]);
  });

  it('never through a behavior no building block exposes', () => {
    const model = modelOf([ORDER], [PLACE], [invokes(PLACE, PRICE_OF)]);
    expect(dependenciesOf(model)).toEqual([]);
  });

  it('once, with everything it follows from', () => {
    const model = modelOf(
      [ORDER, PRICE],
      [PLACE, ADD_LINE, PRICE_OF],
      [
        state(ORDER, PRICE),
        invokes(PLACE, PRICE_OF),
        invokes(ADD_LINE, PRICE_OF),
      ],
    );
    const found = dependenciesOf(model).filter(
      ({ kind }) => kind === 'building_block_depends_on_building_block',
    );
    expect(found).toEqual([
      {
        kind: 'building_block_depends_on_building_block',
        from: ORDER,
        to: PRICE,
        via: [
          `has_state|${ORDER}|#Price`,
          `behavior_invokes_behavior|${PLACE}|${PRICE_OF}`,
          `behavior_invokes_behavior|${ADD_LINE}|${PRICE_OF}`,
        ],
      },
    ]);
  });

  it('each way round, as two dependencies', () => {
    const model = modelOf(
      [ORDER, PRICE],
      [],
      [state(ORDER, PRICE), state(PRICE, ORDER)],
    );
    expect(buildingBlockPairs(dependenciesOf(model))).toEqual([
      'sales.orders.Order -> sales.pricing.Price',
      'sales.pricing.Price -> sales.orders.Order',
    ]);
    expect(modulePairs(dependenciesOf(model))).toEqual([
      'sales.orders -> sales.pricing',
      'sales.pricing -> sales.orders',
    ]);
  });
});

describe('A building block depends on another through its signature and its supertypes', () => {
  const REPOSITORY = BuildingBlockId.parse(
    'building_block|sales.orders.OrderRepository',
  );
  const SAVE = 'behavior|sales.orders.OrderRepository.save';
  const FACTORY = BuildingBlockId.parse(
    'building_block|sales.orders.OrderFactory',
  );
  const CREATE = 'behavior|sales.orders.OrderFactory.create';

  it('when one of its behaviors takes it as an input', () => {
    const model = modelOf([REPOSITORY, ORDER], [SAVE], [input(SAVE, ORDER)]);
    expect(dependenciesOf(model)).toContainEqual({
      kind: 'building_block_depends_on_building_block',
      from: REPOSITORY,
      to: ORDER,
      via: [`has_input|${SAVE}|#Order`],
    });
  });

  it('when one of its behaviors gives it back', () => {
    const model = modelOf([FACTORY, ORDER], [CREATE], [output(CREATE, ORDER)]);
    expect(dependenciesOf(model)).toContainEqual({
      kind: 'building_block_depends_on_building_block',
      from: FACTORY,
      to: ORDER,
      via: [`has_output|${CREATE}|#result`],
    });
  });

  it('when it extends or implements it', () => {
    const model = modelOf(
      [ORDER, ORDER_LINE],
      [],
      [extending(ORDER, ORDER_LINE)],
    );
    expect(dependenciesOf(model)).toContainEqual({
      kind: 'building_block_depends_on_building_block',
      from: ORDER,
      to: ORDER_LINE,
      via: [`extends|${ORDER}|${ORDER_LINE}`],
    });
  });

  it('on a building block that does the work, taken as an input', () => {
    const model = modelOf(
      [ORDER, REPOSITORY],
      [PLACE],
      [input(PLACE, REPOSITORY)],
    );
    expect(buildingBlockPairs(dependenciesOf(model))).toEqual([
      'sales.orders.Order -> sales.orders.OrderRepository',
    ]);
  });

  it('only on what it extends directly', () => {
    const model = modelOf(
      [ORDER, ORDER_LINE, PRICE],
      [],
      [extending(ORDER, ORDER_LINE), extending(ORDER_LINE, PRICE)],
    );
    expect(buildingBlockPairs(dependenciesOf(model))).toEqual([
      'sales.orders.Order -> sales.orders.OrderLine',
      'sales.orders.OrderLine -> sales.pricing.Price',
    ]);
  });

  it('never through an input or an output typed by a primitive', () => {
    const model = modelOf(
      [ORDER],
      [PLACE],
      [
        input(PLACE, 'primitive|string', 'note'),
        output(PLACE, 'primitive|uuid'),
      ],
    );
    expect(dependenciesOf(model)).toEqual([]);
  });

  it('never on itself, through its own type in its signature', () => {
    const model = modelOf(
      [ORDER],
      [PLACE, ADD_LINE],
      [input(ADD_LINE, ORDER), output(PLACE, ORDER)],
    );
    expect(dependenciesOf(model)).toEqual([]);
  });

  it('never through a behavior no building block exposes', () => {
    const model = modelOf(
      [ORDER],
      [],
      [input(PLACE, ORDER), output(PRICE_OF, ORDER)],
    );
    expect(dependenciesOf(model)).toEqual([]);
  });

  it('never on a type the model does not list', () => {
    const model = modelOf(
      [ORDER],
      [PLACE],
      [input(PLACE, PRICE), extending(ORDER, PRICE)],
    );
    expect(dependenciesOf(model)).toEqual([]);
  });

  it('once, with every relation it follows from, in the model’s order', () => {
    const model = modelOf(
      [ORDER, PRICE],
      [PLACE],
      [
        state(ORDER, PRICE),
        input(PLACE, PRICE),
        output(PLACE, PRICE),
        extending(ORDER, PRICE),
      ],
    );
    expect(
      dependenciesOf(model).filter(
        ({ kind }) => kind === 'building_block_depends_on_building_block',
      ),
    ).toEqual([
      {
        kind: 'building_block_depends_on_building_block',
        from: ORDER,
        to: PRICE,
        via: [
          `has_state|${ORDER}|#Price`,
          `has_input|${PLACE}|#Price`,
          `has_output|${PLACE}|#result`,
          `extends|${ORDER}|${PRICE}`,
        ],
      },
    ]);
  });
});

describe('A module depends on another', () => {
  it('when a building block of one depends on a building block of the other', () => {
    const model = modelOf([ORDER, PRICE], [], [state(ORDER, PRICE)]);
    expect(dependenciesOf(model)).toContainEqual({
      kind: 'module_depends_on_module',
      from: ModuleId.parse('module|sales.orders'),
      to: ModuleId.parse('module|sales.pricing'),
      via: [`building_block_depends_on_building_block|${ORDER}|${PRICE}`],
    });
  });

  it('at each level where the two module trees part', () => {
    const model = modelOf([ORDER, INVOICE], [], [state(ORDER, INVOICE)]);
    expect(modulePairs(dependenciesOf(model))).toEqual([
      'sales.orders -> billing.invoices',
      'sales.orders -> billing',
      'sales -> billing.invoices',
      'sales -> billing',
    ]);
  });

  it('once, with every building-block dependency it follows from', () => {
    const model = modelOf(
      [ORDER, ORDER_LINE, PRICE],
      [],
      [state(ORDER, PRICE), state(ORDER_LINE, PRICE)],
    );
    const modules = dependenciesOf(model).filter(
      ({ kind }) => kind === 'module_depends_on_module',
    );
    expect(modules).toEqual([
      {
        kind: 'module_depends_on_module',
        from: ModuleId.parse('module|sales.orders'),
        to: ModuleId.parse('module|sales.pricing'),
        via: [
          `building_block_depends_on_building_block|${ORDER}|${PRICE}`,
          `building_block_depends_on_building_block|${ORDER_LINE}|${PRICE}`,
        ],
      },
    ]);
  });

  it('never when both building blocks are in it', () => {
    const model = modelOf([ORDER, ORDER_LINE], [], [state(ORDER, ORDER_LINE)]);
    expect(modulePairs(dependenciesOf(model))).toEqual([]);
  });

  it('never on a module it contains, nor on the module round it, either way', () => {
    const model = modelOf(
      [ORDER, CLIENT],
      [],
      [state(ORDER, CLIENT), state(CLIENT, ORDER)],
    );
    expect(buildingBlockPairs(dependenciesOf(model))).toHaveLength(2);
    expect(modulePairs(dependenciesOf(model))).toEqual([]);
  });

  it('never through a building block no module contains', () => {
    const model = modelOf([ORDER, PRICE], [], [state(ORDER, PRICE)]);
    const unplaced = {
      ...model,
      relations: model.relations.filter(
        (relation) =>
          !(relation.kind === 'module_contains_block' && relation.to === PRICE),
      ),
    };
    expect(buildingBlockPairs(dependenciesOf(unplaced))).toHaveLength(1);
    expect(modulePairs(dependenciesOf(unplaced))).toEqual([]);
  });
});

describe('The dependencies of a model', () => {
  it('list the building blocks first, then the modules', () => {
    const model = modelOf(
      [ORDER, PRICE, INVOICE],
      [PLACE, ISSUE],
      [state(ORDER, PRICE), invokes(PLACE, ISSUE)],
    );
    expect(dependenciesOf(model).map(({ kind }) => kind)).toEqual([
      'building_block_depends_on_building_block',
      'building_block_depends_on_building_block',
      'module_depends_on_module',
      'module_depends_on_module',
      'module_depends_on_module',
      'module_depends_on_module',
      'module_depends_on_module',
    ]);
  });

  it('are none for a model with no relations', () => {
    expect(dependenciesOf(modelOf([], [], []))).toEqual([]);
  });
});
