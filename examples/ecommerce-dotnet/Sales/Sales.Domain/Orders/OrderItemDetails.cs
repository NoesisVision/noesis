using MyCompany.ECommerce.Sales.Products;
using NoesisVision.Annotations.Domain.DDD;

namespace MyCompany.ECommerce.Sales.Orders;

[DddValueObject]
public readonly record struct OrderItemDetails(ProductAmount ProductAmount, Order.PriceAgreement PriceAgreement);
