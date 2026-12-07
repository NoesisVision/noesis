using MyCompany.ECommerce.Sales.Commons;
using MyCompany.ECommerce.Sales.Products;
using NoesisVision.Annotations.Domain.DDD;

namespace MyCompany.ECommerce.Sales.Pricing.PriceLists;

[DddValueObject]
public readonly record struct BasePrice(ProductUnit ProductUnit, Money Price)
{
    public override string ToString() => $"Base price of {ProductUnit}: {Price}";
}
