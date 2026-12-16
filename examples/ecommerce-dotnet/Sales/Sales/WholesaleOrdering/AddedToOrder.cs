using NoesisVision.Annotations.Logical;

namespace MyCompany.ECommerce.Sales.WholesaleOrdering;

[Layer("Application")]
[Event]
public readonly record struct AddedToOrder(
    Guid OrderId,
    Guid ProductId,
    int Amount,
    string UnitCode) : OrderEvent;
