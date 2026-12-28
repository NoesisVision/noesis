using MyCompany.ECommerce.Sales.Clients;
using MyCompany.ECommerce.Sales.Orders;
using NodaTime;

namespace MyCompany.ECommerce.Sales.OnlineOrdering;

[Layer("Application")]
[Event]
internal sealed record OrderPlaced(
    OrderId OrderId,
    ClientId ClientId,
    Instant PlacedOn) : OrderEvent;
