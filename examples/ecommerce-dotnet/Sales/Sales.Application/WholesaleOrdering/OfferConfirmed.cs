using System.Collections.Immutable;
using NoesisVision.Annotations.Logical;

namespace MyCompany.ECommerce.Sales.WholesaleOrdering;

[Event]
public readonly record struct OfferConfirmed(
    Guid OrderId,
    ImmutableArray<QuoteDto> Quotes) : OrderEvent;
