using NoesisVision.Annotations.Logical;

namespace MyCompany.ECommerce.Sales.WholesaleOrdering;

[Event]
public readonly record struct OrderPlaced(
    Guid OrderId,
    [property: IsNotSourceOfTruth] Guid ClientId,
    DateTime PlacedOn) : OrderEvent;
