using System.Collections.Immutable;

namespace MyCompany.ECommerce.Sales.OnlineOrdering;

public readonly record struct CartPriced(
    DateTime PricedOn,
    Guid ClientId,
    string Currency,
    ImmutableArray<QuoteDto> Quotes);
