using System.Collections.Immutable;
using MyCompany.ECommerce.Sales.Clients;
using MyCompany.ECommerce.Sales.Commons;
using NoesisVision.Annotations.Logical;

namespace MyCompany.ECommerce.Sales.OnlineOrdering;

[Layer("Application")]
[Event]
public readonly record struct CartPriced(
    DateTime PricedOn,
    ClientId ClientId,
    Currency Currency,
    ImmutableArray<QuoteDto> Quotes);
