using MyCompany.ECommerce.TechnicalStuff.Application;

namespace MyCompany.ECommerce.Sales.WholesaleOrdering;

public readonly record struct AddToOrder(
    Guid OrderId,
    Guid ProductId,
    int Amount,
    string UnitCode)
    : Command;
