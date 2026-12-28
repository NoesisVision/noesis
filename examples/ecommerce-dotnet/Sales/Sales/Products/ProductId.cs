using NoesisVision.Annotations.Logical;
using NoesisVision.TechToolkit;
using NoesisVision.TechToolkit.Domain;

namespace MyCompany.ECommerce.Sales.Products;

[Layer("Domain")]
[ValueObject]
public readonly record struct ProductId : ValueObject<Guid>
{
    public Guid Value
    {
        get;
        init => field = value != Guid.Empty ? value : throw new DomainError("A product id cannot be empty.");
    }

    public ProductId(Guid value) => Value = value;

    public static ProductId New() => new(Guid.NewGuid());

    public static bool TryParse(string? text, out ProductId id) => ValueObjects.TryParse<ProductId, Guid>(text, out id);

    public override string ToString() => $"Product: {Value}";
}
