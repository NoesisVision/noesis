using MyCompany.ECommerce.Sales.Clients;
using MyCompany.ECommerce.Sales.Orders;

namespace MyCompany.ECommerce.Sales.OnlineOrdering;

[Layer("Application")]
[Dto]
[IsNotSourceOfTruth]
internal sealed record OrderDetails(
    OrderId OrderId,
    ClientId ClientId,
    ImmutableArray<QuoteDto> Quotes);
