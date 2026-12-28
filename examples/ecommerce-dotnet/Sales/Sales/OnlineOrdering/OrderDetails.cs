using System.Collections.Immutable;
using MyCompany.ECommerce.Sales.Clients;
using MyCompany.ECommerce.Sales.Orders;
using NoesisVision.Annotations.Logical;

namespace MyCompany.ECommerce.Sales.OnlineOrdering;

[Layer("Application")]
[Dto]
[IsNotSourceOfTruth]
public readonly record struct OrderDetails(
    OrderId OrderId,
    ClientId ClientId,
    ImmutableArray<QuoteDto> Quotes);
