using System.Collections.Immutable;

namespace MyCompany.ECommerce.Sales.WholesaleOrdering;

public readonly record struct OfferConfirmed(
    Guid OrderId,
    ImmutableArray<QuoteDto> Quotes)
    : OrderEvent;
