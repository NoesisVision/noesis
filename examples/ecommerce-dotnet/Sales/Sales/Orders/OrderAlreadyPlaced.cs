namespace MyCompany.ECommerce.Sales.Orders;

[Layer("Domain")]
[ValueObject]
internal sealed class OrderAlreadyPlaced(string message) : OperationRefusedError(message, code: "order-already-placed");
