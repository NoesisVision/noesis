using NoesisVision.Annotations.Logical;
using NoesisVision.TechToolkit.Application;

namespace MyCompany.ECommerce.Sales.WholesaleOrdering;

[Layer("Application")]
[Command]
public readonly record struct AddToOrder(
    Guid OrderId,
    Guid ProductId,
    int Amount,
    string UnitCode)
    : Command;
