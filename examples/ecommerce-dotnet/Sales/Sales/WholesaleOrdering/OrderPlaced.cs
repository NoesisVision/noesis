using MyCompany.ECommerce.Sales.Clients;
using MyCompany.ECommerce.Sales.Orders;
using NoesisVision.Annotations.Logical;

namespace MyCompany.ECommerce.Sales.WholesaleOrdering;

[Layer("Application")]
[Event]
public readonly record struct OrderPlaced(
    OrderId OrderId,
    ClientId ClientId,
    DateTime PlacedOn) : OrderEvent;
