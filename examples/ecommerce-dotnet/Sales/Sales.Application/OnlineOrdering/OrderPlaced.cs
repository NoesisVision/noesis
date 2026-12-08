using NoesisVision.Annotations.Logical;

namespace MyCompany.ECommerce.Sales.OnlineOrdering;

[Event]
public readonly record struct OrderPlaced(
    Guid OrderId,
    Guid ClientId,
    DateTime PlacedOn)
    : OrderEvent;
