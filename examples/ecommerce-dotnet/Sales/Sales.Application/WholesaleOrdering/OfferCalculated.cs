using System.Collections.Immutable;

namespace MyCompany.ECommerce.Sales.WholesaleOrdering;

public readonly record struct OfferCalculated(Guid OrderId, ImmutableArray<QuoteDto> Quotes);
