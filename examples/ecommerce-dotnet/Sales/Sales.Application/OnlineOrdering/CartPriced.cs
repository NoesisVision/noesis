using System.Collections.Immutable;
using NoesisVision.Annotations.Logical;

namespace MyCompany.ECommerce.Sales.OnlineOrdering;

[ValueObject]
public readonly record struct CartPriced(
    DateTime PricedOn,
    Guid ClientId,
    string Currency,
    ImmutableArray<QuoteDto> Quotes);
