using MyCompany.ECommerce.Sales.Orders;
using NoesisVision.Annotations.Logical;
using NoesisVision.TechToolkit.Application;

namespace MyCompany.ECommerce.Sales.Fulfillment;

[Layer("Application")]
[Command]
public readonly record struct RequestOrderAcceptance(OrderId OrderId) : Command;
