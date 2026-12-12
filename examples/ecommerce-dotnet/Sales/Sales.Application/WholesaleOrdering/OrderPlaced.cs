using NoesisVision.Annotations.Logical;

namespace MyCompany.ECommerce.Sales.WholesaleOrdering;

[Event]
public readonly record struct OrderPlaced(
    Guid OrderId,
    Guid ClientId,
    DateTime PlacedOn) : OrderEvent;
