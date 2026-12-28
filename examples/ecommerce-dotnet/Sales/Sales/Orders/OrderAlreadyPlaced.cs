namespace MyCompany.ECommerce.Sales.Orders;

[Layer("Domain")]
[ValueObject]
internal sealed class OrderAlreadyPlaced(string message) : DomainError(message, code: "order-already-placed");
