using System.Collections.Immutable;
using NoesisVision.Annotations.Logical;

namespace MyCompany.ECommerce.Sales.OnlineOrdering;

[Layer("Application")]
[Event]
public readonly record struct CartPriced(
    DateTime PricedOn,
    Guid ClientId,
    string Currency,
    ImmutableArray<QuoteDto> Quotes);
