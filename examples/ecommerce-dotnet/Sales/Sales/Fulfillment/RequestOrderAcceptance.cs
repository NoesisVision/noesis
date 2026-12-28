using MyCompany.ECommerce.Sales.Orders;

namespace MyCompany.ECommerce.Sales.Fulfillment;

[Layer("Application")]
[Command]
internal sealed record RequestOrderAcceptance(OrderId OrderId) : Command;
