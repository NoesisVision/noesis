using MyCompany.ECommerce.Sales.Clients;
using MyCompany.ECommerce.Sales.Orders;
using NodaTime;

namespace MyCompany.ECommerce.Sales.WholesaleOrdering;

[Layer("Application")]
[Event]
internal sealed record OrderPlaced(
    OrderId OrderId,
    ClientId ClientId,
    Instant PlacedOn) : OrderEvent;
