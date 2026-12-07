namespace MyCompany.ECommerce.Sales.WholesaleOrdering;

public readonly record struct OrderCreated(
    Guid OrderId,
    Guid ClientId,
    string SalesChannel)
    : OrderEvent;
