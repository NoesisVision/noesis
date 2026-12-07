namespace MyCompany.ECommerce.Sales.WholesaleOrdering;

public readonly record struct AddedToOrder(
    Guid OrderId,
    Guid ProductId,
    int Amount,
    string UnitCode)
    : OrderEvent;
