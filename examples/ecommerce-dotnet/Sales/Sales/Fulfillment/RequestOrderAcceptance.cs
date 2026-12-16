using MyCompany.ECommerce.TechnicalStuff.Application;
using NoesisVision.Annotations.Logical;

namespace MyCompany.ECommerce.Sales.Fulfillment;

[Layer("Application")]
[Command]
public readonly record struct RequestOrderAcceptance(Guid OrderId) : Command;
