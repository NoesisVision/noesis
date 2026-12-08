using MyCompany.ECommerce.Sales.Products;
using NoesisVision.Annotations.Logical;

namespace MyCompany.ECommerce.Sales.Orders;

[ValueObject]
public readonly record struct OrderItemDetails(ProductAmount ProductAmount, Order.PriceAgreement PriceAgreement);
