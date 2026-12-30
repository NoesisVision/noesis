namespace MyCompany.ECommerce.Sales.Orders;

[Layer("Domain")]
[ValueObject]
internal sealed class OrderWithoutProducts() : OperationRefusedError(
    "The order has no products.",
    code: "order-without-products");
