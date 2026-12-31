import { SystemModel } from '#backend/app/system-model/system-model.ts';
import { callIndexOf } from '../src/features/system-model/call-sequence';
import { governedRulesOf } from '../src/features/system-model/governed-rules';
import { explorationOf } from '../src/features/system-model/system-model-exploration';
import { designOf } from '../src/features/system-model/system-model.model';
import type { PictureReading } from '../src/features/system-model/ui/exploration/picture-face';
import scanned from './fixtures/ecommerce-dotnet.system-model.json';

const model = SystemModel.parse(scanned);
export const exploration = explorationOf(model);
export const elements = new Map(
  exploration.elements.map((each) => [each.id, each]),
);
export const calls = callIndexOf(exploration.edges.invokes, elements);
export const rules = governedRulesOf(model);
export const design = designOf(model);

export const WHOLESALE = 'manual_process|Wholesale ordering';
export const CONFIRM_OFFER =
  'behavior|Sales.WholesaleOrdering.WholesaleOrderingService.Confirm offer';
export const PLACE_ORDER =
  'behavior|Sales.WholesaleOrdering.WholesaleOrderingService.Place wholesale order';
export const ORDER_PLACE = 'behavior|Sales.Orders.Order.Place';
export const CONFIRM_PRICES =
  'behavior|Sales.Orders.Order.ConfirmPrices(Offer, PriceChangesPolicy)';
export const FULFILL_ORDER =
  'behavior|Sales.Fulfillment.OrderPlacedHandler.Fulfill wholesale order';
export const CONFIRMED_PRICES_RULE =
  'rule|Sales.WholesaleOrdering.Order is placed only with confirmed prices';
export const MONEY = 'building_block|Sales.Commons.Money';
export const OFFER_MODIFIER = 'building_block|Sales.Pricing.OfferModifier';
export const PRICE_CHANGES_POLICY =
  'building_block|Sales.Orders.PriceChanges.PriceChangesPolicy';

export const UNREAD: PictureReading = {
  selected: null,
  changes: undefined,
  onRead: () => {},
};

export const labelsOf = (html: string) =>
  [...html.matchAll(/<button[^>]*aria-label="([^"]*)"/g)].map(
    ([, label]) => label ?? '',
  );

export const namesOf = (of: readonly { name: string }[]) =>
  of.map(({ name }) => name);
