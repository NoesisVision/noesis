namespace MyCompany.ECommerce.Sales.Orders;

/// <summary>The client adds a product before placing the order.</summary>
[Layer("Domain")]
[ValueObject]
internal sealed class OrderWithoutProducts() : FixableDomainError(
    "An order without products cannot be placed.",
    code: "order-without-products");
