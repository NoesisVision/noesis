using MyCompany.ECommerce.Sales.Commons;
using MyCompany.ECommerce.Sales.Products;

namespace MyCompany.ECommerce.Sales.Pricing.PriceLists;

[Layer("Domain")]
[ValueObject]
internal readonly record struct BasePrice(ProductUnit ProductUnit, Money Price)
{
    public override string ToString() => $"Base price of {ProductUnit}: {Price}";
}
