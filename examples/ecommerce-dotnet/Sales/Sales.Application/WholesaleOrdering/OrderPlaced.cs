namespace MyCompany.ECommerce.Sales.WholesaleOrdering;

public readonly record struct OrderPlaced(
    Guid OrderId,
    Guid ClientId,
    DateTime PlacedOn)
    : OrderEvent;
