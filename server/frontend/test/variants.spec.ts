import { describe, expect, it } from 'bun:test';
import {
  familiesOf,
  type Outsider,
  variantsOf,
} from '../src/features/system-model/variants';
import {
  calls,
  elements,
  exploration,
  MONEY,
  namesOf,
  OFFER_MODIFIER,
  PRICE_CHANGES_POLICY,
} from './ecommerce';

const families = familiesOf(exploration, elements);

const QUOTE_MODIFIER = 'building_block|Sales.Pricing.QuoteModifier';
const SPECIAL_OFFER = 'building_block|Sales.Pricing.SpecialOffers.SpecialOffer';
const CLIENT_LEVEL_DISCOUNTS =
  'building_block|Sales.Pricing.Discounts.ClientLevelDiscounts';

const of = (id: string) => variantsOf(exploration, calls, elements, id);

const told = (outsiders: readonly Outsider[] = []) =>
  outsiders.map(({ behavior, holder }) => `${holder?.name}.${behavior.name}`);

const rowOf = (contract: string, name: string) =>
  of(contract)?.variants.find(({ element }) => element.name === name);

describe('The families of variants', () => {
  it('lists each contract something extends, the largest family first', () => {
    expect(
      families.listed
        .slice(0, 5)
        .map(
          ({ contract, variants, below }) =>
            `${contract.name} ${variants}+${below}`,
        ),
    ).toEqual([
      'OfferModifier 4+2',
      'OrderEvent 6+0',
      'QuoteModifier 3+0',
      'PriceChangesPolicy 2+0',
      'SpecialOffer 2+0',
    ]);
    expect(families.listed).toHaveLength(17);
  });

  it('finds the contract of a variant, and a contract as its own first', () => {
    expect(families.of.get(CLIENT_LEVEL_DISCOUNTS)).toEqual([
      OFFER_MODIFIER,
      QUOTE_MODIFIER,
    ]);
    expect(families.of.get(SPECIAL_OFFER)).toEqual([
      SPECIAL_OFFER,
      OFFER_MODIFIER,
    ]);
    expect(families.of.get(MONEY)).toBeUndefined();
  });
});

describe('The variants of a contract', () => {
  it('says what the contract asks, who chooses a variant and who uses one', () => {
    const policy = of(PRICE_CHANGES_POLICY);
    expect(namesOf(policy?.behaviors ?? [])).toEqual([
      'CanChangePrices(Quote, Quote)',
    ]);
    expect(told(policy?.chosenBy)).toEqual(['PriceChangesPolicies.ChooseFor']);
    expect(told(policy?.usedBy)).toEqual([
      'Order.ConfirmPrices(Offer, PriceChangesPolicy, DateTime)',
      'Order.ConfirmPrices(Offer, PriceChangesPolicy)',
    ]);
  });

  it('has each variant fulfil the contract with a behavior of its own', () => {
    expect(
      of(PRICE_CHANGES_POLICY)?.variants.map(
        ({ element, fulfils }) =>
          `${element.name}: ${fulfils.map(({ own }) => own?.name)}`,
      ),
    ).toEqual([
      'AllowAnyPriceChanges: CanChangePrices',
      'AllowPriceChangesIfTotalPriceIsLower: CanChangePrices',
    ]);
  });

  it('puts a variant of a variant under it', () => {
    expect(
      of(OFFER_MODIFIER)?.variants.map(
        ({ element, depth }) => `${'  '.repeat(depth)}${element.name}`,
      ),
    ).toEqual([
      'ClientLevelDiscounts',
      'IndividualSalesConditions',
      'ProductLevelDiscounts',
      'SpecialOffer',
      '  EverySecondBoxForHalfPrice',
      '  ThreeForTwo',
    ]);
  });

  it('says what a variant has beyond the contract', () => {
    const client = rowOf(OFFER_MODIFIER, 'ClientLevelDiscounts');
    expect(
      client?.state.map(({ name, typeName }) => `${name}: ${typeName}`),
    ).toEqual(['_baseDiscount: PercentageDiscount']);
    expect(namesOf(client?.adds ?? [])).toEqual(['ApplyOn(Quote)']);
    expect(namesOf(client?.alsoExtends ?? [])).toEqual(['QuoteModifier']);
    expect(
      namesOf(rowOf(OFFER_MODIFIER, 'IndividualSalesConditions')?.calls ?? []),
    ).toEqual(['ClientLevelDiscounts', 'ProductLevelDiscounts']);
  });

  it('names what is asked and what is added by what it takes, to tell namesakes apart', () => {
    expect(namesOf(of(OFFER_MODIFIER)?.behaviors ?? [])).toEqual([
      'ApplyOn(Offer)',
    ]);
    expect(
      namesOf(rowOf(OFFER_MODIFIER, 'ProductLevelDiscounts')?.adds ?? []),
    ).toEqual(['ApplyOn(Quote)', 'Of(ProductDiscount)']);
  });

  it('is not told for what nothing extends', () => {
    expect(of(MONEY)).toBeNull();
  });
});
