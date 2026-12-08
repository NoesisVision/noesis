using MyCompany.ECommerce.TechnicalStuff.Application;
using NoesisVision.Annotations.Logical;

namespace MyCompany.ECommerce.Sales.WholesaleOrdering;

[Command]
public readonly record struct AddToOrder(
    Guid OrderId,
    Guid ProductId,
    int Amount,
    string UnitCode)
    : Command;
