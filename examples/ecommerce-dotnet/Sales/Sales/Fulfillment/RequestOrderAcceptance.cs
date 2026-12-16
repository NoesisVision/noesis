using NoesisVision.Annotations.Logical;
using NoesisVision.TechToolkit.Application;

namespace MyCompany.ECommerce.Sales.Fulfillment;

[Layer("Application")]
[Command]
public readonly record struct RequestOrderAcceptance(Guid OrderId) : Command;
