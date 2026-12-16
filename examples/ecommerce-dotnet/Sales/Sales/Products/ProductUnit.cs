using NoesisVision.Annotations.Logical;

namespace MyCompany.ECommerce.Sales.Products;

[Layer("Domain")]
[ValueObject]
public readonly record struct ProductUnit(ProductId ProductId, AmountUnit Unit)
{
    public override string ToString() => $"{Unit} of {ProductId}";
}
