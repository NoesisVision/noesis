using MyCompany.ECommerce.Sales.Products;
using NoesisVision.Annotations.Domain.DDD;

namespace MyCompany.ECommerce.Sales.Pricing.Discounts;

[DddValueObject]
public readonly record struct ProductDiscount(ProductUnit ProductUnit, Discount Discount)
{
    public override string ToString() => $"{Discount} for {ProductUnit}";
}
