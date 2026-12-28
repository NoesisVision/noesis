namespace MyCompany.ECommerce.Sales.Orders;

[Layer("Domain")]
[ValueObject]
internal sealed class OrderWithoutProducts() : FixableDomainError(
    "An order without products cannot be placed.",
    code: "order-without-products");
