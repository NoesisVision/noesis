using MyCompany.ECommerce.Sales.Commons;
using MyCompany.ECommerce.Sales.Products;
using NoesisVision.Annotations.Logical;

namespace MyCompany.ECommerce.Sales.Pricing.PriceLists;

[Layer("Domain")]
[ValueObject]
public readonly record struct BasePrice(ProductUnit ProductUnit, Money Price)
{
    public override string ToString() => $"Base price of {ProductUnit}: {Price}";
}
