using MyCompany.ECommerce.Sales.Clients;
using MyCompany.ECommerce.Sales.Orders;
using MyCompany.ECommerce.Sales.SalesChannels;

namespace MyCompany.ECommerce.Sales.WholesaleOrdering;

[Layer("Application")]
[Event]
internal sealed record OrderCreated(
    OrderId OrderId,
    ClientId ClientId,
    SalesChannel SalesChannel) : OrderEvent;
