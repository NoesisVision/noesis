using NoesisVision.Annotations.Domain.DDD;

namespace MyCompany.ECommerce.Sales.Products;

[DddValueObject]
public readonly record struct ProductUnit(ProductId ProductId, AmountUnit Unit)
{
    public override string ToString() => $"{Unit} of {ProductId}";
}
