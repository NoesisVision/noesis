# ecommerce-dotnet: domain problems found in the review of 2026-12-28

Commit `bede3413`. These came out of the review in
[2026-12-28-ecommerce-dotnet-and-toolkits.md](2026-12-28-ecommerce-dotnet-and-toolkits.md). They are problems of
the example's domain and application logic, not of coding style or of the toolkits, so the owner moved them here
to fix in another session. Each one was reproduced or confirmed in the source by the lead reviewer; the mark after
a title says which. Paths are relative to the repository root; `Sales/` means `examples/ecommerce-dotnet/Sales/Sales/`.

## 1. A price can go below zero (re-run)

Two independent causes, one missing invariant.

- [EverySecondBoxForHalfPrice.cs:23](../../examples/ecommerce-dotnet/Sales/Sales/Pricing/SpecialOffers/EverySecondBoxForHalfPrice.cs#L23):
  `2 * boxes` overflows `int` from 2³⁰ boxes. `GET quick-quotes …amount=1073741824&unit=Box` answers
  `"price":{"value":-80530636800}`. The order then passes the maximum-total-cost check, is confirmed, placed and stored.
- [PercentageDiscount.cs:9](../../examples/ecommerce-dotnet/Sales/Sales/Pricing/Discounts/PercentageDiscount.cs#L9):
  [Percentage](../../examples/ecommerce-dotnet/Sales/Sales/Commons/Percentage.cs#L7) has no bounds. A 150 % discount
  turns 1000 PLN into −500 PLN. `ValueDiscount` clamps at zero; this one does not.
  A discount outside 0–100 % should also be refused where it is created.

```csharp
// EverySecondBoxForHalfPrice — before
var allHalves = 2 * boxes;
var paidHalves = allHalves - halfPricedBoxes;
return quote.ChangePrice(quote.Price * paidHalves / allHalves);
// after
var allHalves = 2m * boxes;
return quote.ChangePrice(quote.Price * (allHalves - halfPricedBoxes) / allHalves);

// PercentageDiscount — after
public Money ApplyOn(Money price) => Money.Max(price * (Percentage.Of100() - Value), Money.Zero(price.Currency));
```

Add the invariant once, so the next modifier cannot break it: `Quote.ChangePrice` refuses a price below zero
with an `UnfixableDomainError`. The same overflow in
[Amount.cs:22](../../examples/ecommerce-dotnet/Sales/Sales/Products/Amount.cs#L22) is reported as
"amount not positive"; use `checked` and a proper error, or an upper bound in `Amount`.

## 2. Prices are never rounded (re-run)

[ExchangeRate.cs:40](../../examples/ecommerce-dotnet/Sales/Sales/ExchangeRates/ExchangeRate.cs#L40) divides and
keeps all 28 digits. At 4.3 PLN/EUR, the rate the type's own definition quotes, 1000 PLN is
`232.55813953488372093023255814 EUR`. Confirmation compares offers exactly
([WholesaleOrderingService.cs:96](../../examples/ecommerce-dotnet/Sales/Sales/WholesaleOrdering/WholesaleOrderingService.cs#L96),
[OnlineOrderingService.cs:38](../../examples/ecommerce-dotnet/Sales/Sales/OnlineOrdering/OnlineOrderingService.cs#L38)), so:

```
POST offer-confirmations  "value": 232.5581395348837   (JSON.parse → JSON.stringify)  → 422 offer-outdated
POST offer-confirmations  "value": 232.56                                             → 422 offer-outdated
POST offer-confirmations  the exact 29-digit text                                     → 200, stored as agreed price
```

`Money.ToString` prints `232.56 EUR`, so logs disagree with the stored value. The half-price offer gives 0.015 PLN.

Fix: round once, where a quote gets its final price, and give the columns a scale.

```csharp
// CalculatePrices.For — after the modifiers and the exchange rate
.Apply(exchangeRate)
.Rounded();                       // each quote: decimal.Round(value, 2, MidpointRounding.AwayFromZero)
```

```sql
agreed_price numeric(19, 2) null,   -- SqlOrderRepository.sql:3,14
```

Add a spec with a rate of 4.3; today's spec uses 1000 / 4.

## 3. Code no use case reaches (read)

- No production caller: `Fulfillment/` (the handler is never registered), `Integrations/Payments/`,
  `Integrations/ProductsDelivery/`, `AllOrderDetails`, `OrderItemDetails`, `PriceListRepository.GetBasePriceFor`.
  The reviewer deleted these 15 files: the build and 159 specs stay green. The lead confirmed by search that
  nothing calls them.
- Reached only by one test: the notes of `OrderHeader`
  ([OrderHeader.cs:80-99](../../examples/ecommerce-dotnet/Sales/Sales/Orders/OrderHeader.cs#L80)), their table and
  the whole header update statement. If notes stay, they also come back in another order than added when two share
  an instant ([SqlOrderRepository.Headers.cs:24](../../examples/ecommerce-dotnet/Sales/Sales/Orders/SqlOrderRepository.Headers.cs#L24) sorts by a random id).
- Ten adapters only `throw new NotImplementedException()`, so the real host cannot price a cart or place an order.
  The example does not say this is intended.
- [Order.cs:203-208](../../examples/ecommerce-dotnet/Sales/Sales/Orders/Order.cs#L203) `CalculateOffer` only forwards
  to `calculatePrices.For`.

Fix: delete the first group, give notes a use case with specs or delete them, state the stubs in a README.

## 4. Expired price agreements (re-run)

After a EUR price expires, the order can never be confirmed in PLN
([Order.cs:114](../../examples/ecommerce-dotnet/Sales/Sales/Orders/Order.cs#L114) ignores validity), and `Add`
counts an expired confirmed price in the cost limit
([Order.cs:98](../../examples/ecommerce-dotnet/Sales/Sales/Orders/Order.cs#L98)). Both reproduce; no spec says
what is intended.

Possible fix for the first: ignore an agreement that has expired or that the offer replaces.

```csharp
if (_items.Any(item => !offer.TryGetPrice(item.Id, out _)
        && item.PriceAgreement.IsValidOn(now)
        && item.PriceAgreement.Price is Money price && price.Currency != offer.Currency))
    throw new OrderInAnotherCurrency();
```

## 5. The outbox port is synchronous (read)

[OrderEventsOutbox.Add](../../examples/ecommerce-dotnet/Sales/Sales/OrderEventsOutbox.cs#L7) is
synchronous `void`. A real outbox must write in the transaction; make it `Task`, or add a pre-commit flush?

## 6. The exchange rate is fetched twice (read)

The exchange rate is fetched twice in
`AddToOrder` and `ConfirmOffer`:
[CalculatePrices.cs:43](../../examples/ecommerce-dotnet/Sales/Sales/Pricing/CalculatePrices.cs#L43) and again at
[Order.cs:77](../../examples/ecommerce-dotnet/Sales/Sales/Orders/Order.cs#L77) and
[WholesaleOrderingService.cs:100](../../examples/ecommerce-dotnet/Sales/Sales/WholesaleOrdering/WholesaleOrderingService.cs#L100).

Fetch it once and pass it down. Each fetch is a remote call in production.

## 7. Placing an online order is not idempotent (read)

`POST /orders` ([OnlineOrderingEndpoints.cs:20](../../examples/ecommerce-dotnet/Sales/Sales/OnlineOrdering/OnlineOrderingEndpoints.cs#L20))
creates the id in [Order.Factory.cs:32](../../examples/ecommerce-dotnet/Sales/Sales/Orders/Order.Factory.cs#L32), so five
equal requests give five orders. When the outcome of a commit is unknown, the answer is a 503 that says to check
before the request is repeated, but the client has no id to check.

Fix: the client chooses the id, `PUT /orders/{orderId}`. A repeated request is then a 409, because the row exists, and
the client can read the order by its id. The creation of a wholesale order has the same shape.

## 8. Not decided

- **Rounding policy** (section 2): two decimals for every currency, rounded per quote, away from zero?
- **Notes and the invoicing setter** (section 3): give them a use case with specs, or delete them?
- **`default` of a value object**: `default(Amount).Value == 0`, and `default(Offer)` throws
  `NullReferenceException`. The owner keeps the structs; an analyzer is planned in the toolkit review.
