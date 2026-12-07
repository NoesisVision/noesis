using MyCompany.ECommerce.TechnicalStuff.ValueObjects;
using NoesisVision.Annotations.Domain.DDD;

namespace MyCompany.ECommerce.Sales.Products;

[DddValueObject]
public readonly record struct ProductId(Guid Value) : ValueObject<Guid>
{
    public static ProductId New() => new(Guid.NewGuid());

    public override string ToString() => $"Product: {Value}";
}
