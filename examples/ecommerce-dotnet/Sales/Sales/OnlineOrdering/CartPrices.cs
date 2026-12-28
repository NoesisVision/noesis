using MyCompany.ECommerce.Sales.Clients;
using MyCompany.ECommerce.Sales.Commons;
using NodaTime;

namespace MyCompany.ECommerce.Sales.OnlineOrdering;

[Layer("Application")]
[Dto]
internal sealed record CartPrices(
    Instant PricedOn,
    ClientId ClientId,
    Currency Currency,
    ImmutableArray<QuoteDto> Quotes);
