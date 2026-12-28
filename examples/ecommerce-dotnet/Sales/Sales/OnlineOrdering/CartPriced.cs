using MyCompany.ECommerce.Sales.Clients;
using MyCompany.ECommerce.Sales.Commons;
using NodaTime;

namespace MyCompany.ECommerce.Sales.OnlineOrdering;

[Layer("Application")]
[Event]
internal sealed record CartPriced(
    Instant PricedOn,
    ClientId ClientId,
    Currency Currency,
    ImmutableArray<QuoteDto> Quotes);
