using NoesisVision.Annotations.Domain;

namespace MyCompany.ECommerce.Sales.OnlineOrdering;

[Event]
public readonly record struct OrderPlaced(
    Guid OrderId,
    Guid ClientId,
    DateTime PlacedOn)
    : OrderEvent;
