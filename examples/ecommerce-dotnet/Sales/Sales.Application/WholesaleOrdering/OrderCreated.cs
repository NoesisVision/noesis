using NoesisVision.Annotations.Logical;

namespace MyCompany.ECommerce.Sales.WholesaleOrdering;

[Event]
public readonly record struct OrderCreated(
    Guid OrderId,
    Guid ClientId,
    string SalesChannel) : OrderEvent;
