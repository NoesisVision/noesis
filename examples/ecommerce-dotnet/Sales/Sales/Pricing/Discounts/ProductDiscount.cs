using MyCompany.ECommerce.Sales.Products;

namespace MyCompany.ECommerce.Sales.Pricing.Discounts;

[Layer("Domain")]
[ValueObject]
internal readonly record struct ProductDiscount(ProductUnit ProductUnit, Discount Discount)
{
    public override string ToString() => $"{Discount} for {ProductUnit}";
}
