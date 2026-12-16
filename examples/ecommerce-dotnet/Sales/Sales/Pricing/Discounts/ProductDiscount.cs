using MyCompany.ECommerce.Sales.Products;
using NoesisVision.Annotations.Logical;

namespace MyCompany.ECommerce.Sales.Pricing.Discounts;

[Layer("Domain")]
[ValueObject]
public readonly record struct ProductDiscount(ProductUnit ProductUnit, Discount Discount)
{
    public override string ToString() => $"{Discount} for {ProductUnit}";
}
