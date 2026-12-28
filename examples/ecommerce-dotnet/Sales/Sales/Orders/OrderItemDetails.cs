using MyCompany.ECommerce.Sales.Products;

namespace MyCompany.ECommerce.Sales.Orders;

[Layer("Domain")]
[ValueObject]
internal readonly record struct OrderItemDetails(ProductAmount ProductAmount, Order.PriceAgreement PriceAgreement);
