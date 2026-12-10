using System.Collections.Immutable;
using NoesisVision.Annotations.Logical;

namespace MyCompany.ECommerce.Sales.WholesaleOrdering;

[ValueObject]
public readonly record struct OfferCalculated(Guid OrderId, ImmutableArray<QuoteDto> Quotes);
