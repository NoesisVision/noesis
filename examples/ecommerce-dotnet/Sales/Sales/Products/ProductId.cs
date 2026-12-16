using MyCompany.ECommerce.TechnicalStuff.ValueObjects;
using NoesisVision.Annotations.Logical;

namespace MyCompany.ECommerce.Sales.Products;

[Layer("Domain")]
[ValueObject]
public readonly record struct ProductId(Guid Value) : ValueObject<Guid>
{
    public static ProductId New() => new(Guid.NewGuid());

    public override string ToString() => $"Product: {Value}";
}
