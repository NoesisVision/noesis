import { describe, expect, it } from 'bun:test';
import { SystemModel } from '#backend/app/system-model/system-model.ts';
import {
  boundariesOf,
  boundaryOf,
  type BoundaryPart,
} from '../src/features/system-model/boundary';
import {
  type Exploration,
  type ExploredElement,
  explorationOf,
  type Slot,
} from '../src/features/system-model/system-model-exploration';
import scanned from './fixtures/ecommerce-dotnet.system-model.json';

const exploration = explorationOf(SystemModel.parse(scanned));
const elements = new Map(exploration.elements.map((each) => [each.id, each]));

const ORDER = 'building_block|Sales.Orders.Order';
const ORDER_ITEM = 'building_block|Sales.Orders.Order Item';
const ORDER_HEADER = 'building_block|Sales.Orders.OrderHeader';
const MONEY = 'building_block|Sales.Commons.Money';
const PRODUCT_ID = 'building_block|Sales.Products.ProductId';
const ORDER_ID = 'building_block|Sales.Orders.OrderId';
const SERVICE =
  'building_block|Sales.WholesaleOrdering.WholesaleOrderingService';

const read = (parts: readonly BoundaryPart[], depth = 0): string[] =>
  parts.flatMap(({ slot, parts: inner }) => [
    `${'  '.repeat(depth)}${slot.name}: ${slot.typeName} ${slot.cardinality}`,
    ...read(inner, depth + 1),
  ]);

const block = (
  name: string,
  pattern: ExploredElement['pattern'],
): ExploredElement => ({
  id: `building_block|shop.${name}`,
  kind: 'building_block',
  name,
  pattern,
  container: null,
});

const state = (
  holder: ExploredElement,
  name: string,
  type: ExploredElement,
): Slot => ({
  relation: 'state',
  holder: holder.id,
  name,
  type: type.id as Slot['type'],
  typeName: type.name,
  cardinality: '1',
  position: null,
});

const behavior = (holder: ExploredElement, name: string): ExploredElement => ({
  id: `behavior|shop.${holder.name}.${name}`,
  kind: 'behavior',
  name,
  pattern: null,
  container: holder.id,
});

const shopOf = (
  blocks: readonly ExploredElement[],
  slots: readonly Slot[],
  exposed: readonly ExploredElement[] = [],
) => {
  const of = new Map<string, Slot[]>();
  for (const slot of slots)
    of.set(slot.holder, [...(of.get(slot.holder) ?? []), slot]);
  const behaviors = new Map<string, ExploredElement[]>();
  for (const each of exposed) {
    const holder = each.container ?? '';
    behaviors.set(holder, [...(behaviors.get(holder) ?? []), each]);
  }
  return {
    held: { slots: { of, behaviors } } satisfies Pick<Exploration, 'slots'>,
    known: new Map([...blocks, ...exposed].map((each) => [each.id, each])),
  };
};

const exposedBy = (part: BoundaryPart | undefined) =>
  part?.behaviors.map(({ name }) => name);

describe('The boundary of an aggregate', () => {
  it('holds the state of its root, and of every entity and value under it', () => {
    expect(read(boundaryOf(exploration, elements, ORDER)?.parts ?? [])).toEqual(
      [
        'MaxTotalCost: Money 1',
        '  Currency: Currency 1',
        '  Value: decimal 1',
        'Items: Order Item *',
        '  PriceAgreement: Order PriceAgreement 1',
        '  ProductAmount: ProductAmount 1',
        '    Amount: Amount 1',
        '      Unit: AmountUnit 1',
        '      Value: integer 1',
        '    ProductId: ProductId 1',
        '      Value: uuid 1',
        '    ProductUnit: ProductUnit 1',
        '      Unit: AmountUnit 1',
        '      ProductId: ProductId 1',
        '        Value: uuid 1',
        '  Id: ProductUnit 1',
        '    Unit: AmountUnit 1',
        '    ProductId: ProductId 1',
        '      Value: uuid 1',
        'Id: OrderId 1',
        '  Value: uuid 1',
        'ProductAmounts: ProductAmount *',
        '  Amount: Amount 1',
        '    Unit: AmountUnit 1',
        '    Value: integer 1',
        '  ProductId: ProductId 1',
        '    Value: uuid 1',
        '  ProductUnit: ProductUnit 1',
        '    Unit: AmountUnit 1',
        '    ProductId: ProductId 1',
        '      Value: uuid 1',
        'IsPlaced: boolean 1',
      ],
    );
  });

  it('knows a part by its element, and a primitive by none', () => {
    const parts = boundaryOf(exploration, elements, ORDER)?.parts ?? [];
    expect(parts.map(({ element }) => element?.pattern ?? null)).toEqual([
      'value_object',
      'entity',
      'value_object',
      'value_object',
      null,
    ]);
  });

  it('names the module of a part that lives outside the aggregate’s own', () => {
    const parts = boundaryOf(exploration, elements, ORDER)?.parts ?? [];
    expect(parts.map(({ slot, module }) => `${slot.name} ${module}`)).toEqual([
      'MaxTotalCost Commons',
      'Items null',
      'Id null',
      'ProductAmounts Products',
      'IsPlaced null',
    ]);
  });

  it('shows the behaviors its root exposes', () => {
    expect(
      boundaryOf(exploration, elements, ORDER)?.behaviors.map(
        ({ name }) => name,
      ),
    ).toEqual([
      'Add',
      'ConfirmPrices(Offer, PriceChangesPolicy)',
      'ConfirmPrices(Offer, PriceChangesPolicy, DateTime)',
      'Place',
      'RestoreFrom',
    ]);
  });

  it('shows the behaviors each entity and value under it exposes, however deep', () => {
    const [cost, items] = boundaryOf(exploration, elements, ORDER)?.parts ?? [];
    expect(exposedBy(cost)).toEqual(['Max', 'Zero']);
    expect(exposedBy(items)).toEqual(['For', 'HasSameDataAs']);
    expect(items?.parts.map(exposedBy)).toEqual([
      ['CanChangePrice', 'IsValidOn'],
      ['Of'],
      [],
    ]);
  });

  it('names the factory that creates it and the repository that loads and saves it', () => {
    expect(
      boundaryOf(exploration, elements, ORDER)?.outside.map(
        ({ element, works }) => `${element.name} ${works.join(' · ')}`,
      ),
    ).toEqual(['Order Factory creates', 'Order Repository loads · saves']);
  });

  it('is drawn round an entity or a value as well, with its own state', () => {
    const header = boundaryOf(exploration, elements, ORDER_HEADER);
    expect(header?.root.name).toBe('OrderHeader');
    expect(read(header?.parts ?? [])).toEqual([
      'ClientId: ClientId 1',
      '  Value: uuid 1',
      'InvoicingDetails: InvoicingDetails 0..1',
      '  Name: string 1',
      '  TaxId: string 1',
      'Id: OrderId 1',
      '  Value: uuid 1',
      'Notes: OrderNote *',
      '  OrderId: OrderId 1',
      '    Value: uuid 1',
      '  Id: OrderNoteId 1',
      '    Value: uuid 1',
      '  AddedOn: datetime 1',
      '  ModifiedOn: datetime 0..1',
      '  Text: string 1',
      '  AuthorId: uuid 1',
    ]);
    expect(boundaryOf(exploration, elements, ORDER_ITEM)?.root.id).toBe(
      ORDER_ITEM,
    );
  });

  it('names what is outside for an aggregate only', () => {
    expect(boundaryOf(exploration, elements, ORDER_ID)?.outside).toEqual([]);
  });

  it('is not drawn for any other block', () => {
    expect(boundaryOf(exploration, elements, SERVICE)).toBeNull();
    expect(boundaryOf(exploration, elements, 'building_block|none')).toBeNull();
  });

  it('stops at another aggregate, which keeps its own boundary', () => {
    const order = block('Order', 'aggregate');
    const client = block('Client', 'aggregate');
    const address = block('Address', 'value_object');
    const { held, known } = shopOf(
      [order, client, address],
      [state(order, 'buyer', client), state(client, 'address', address)],
      [behavior(order, 'Place'), behavior(client, 'Move')],
    );
    const [buyer] = boundaryOf(held, known, order.id)?.parts ?? [];
    expect(buyer?.element).toBe(client);
    expect(buyer?.parts).toEqual([]);
    expect(buyer?.behaviors).toEqual([]);
    expect(boundariesOf(held, known).get(address.id)).toEqual([client.id]);
    expect(boundariesOf(held, known).get(client.id)).toEqual([client.id]);
  });

  it('draws a part that holds itself once', () => {
    const catalogue = block('Catalogue', 'aggregate');
    const category = block('Category', 'entity');
    const { held, known } = shopOf(
      [catalogue, category],
      [state(catalogue, 'root', category), state(category, 'parent', category)],
    );
    expect(read(boundaryOf(held, known, catalogue.id)?.parts ?? [])).toEqual([
      'root: Category 1',
      '  parent: Category 1',
    ]);
  });
});

describe('The boundaries an element is in', () => {
  const boundaries = boundariesOf(exploration, elements);

  it('are the aggregate itself, for an aggregate', () => {
    expect(boundaries.get(ORDER)).toEqual([ORDER]);
  });

  it('are the aggregates that hold it, however deep', () => {
    expect(boundaries.get(ORDER_ITEM)).toEqual([ORDER]);
    expect(boundaries.get(MONEY)).toEqual([ORDER]);
    expect(boundaries.get(PRODUCT_ID)).toEqual([ORDER]);
  });

  it('are its own, for an entity or a value no aggregate holds', () => {
    expect(boundaries.get(ORDER_HEADER)).toEqual([ORDER_HEADER]);
  });

  it('are none for any other block', () => {
    expect(boundaries.has(SERVICE)).toBe(false);
  });

  it('are every aggregate that holds a shared value, by name', () => {
    const order = block('Order', 'aggregate');
    const invoice = block('Invoice', 'aggregate');
    const line = block('OrderLine', 'entity');
    const money = block('Money', 'value_object');
    const { held, known } = shopOf(
      [order, invoice, line, money],
      [
        state(order, 'lines', line),
        state(line, 'price', money),
        state(invoice, 'total', money),
      ],
    );
    expect(boundariesOf(held, known).get(money.id)).toEqual([
      invoice.id,
      order.id,
    ]);
    expect(boundariesOf(held, known).get(line.id)).toEqual([order.id]);
  });
});
