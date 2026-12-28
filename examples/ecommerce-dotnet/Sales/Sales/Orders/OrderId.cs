using NoesisVision.Annotations.Logical;
using NoesisVision.TechToolkit;
using NoesisVision.TechToolkit.Domain;

namespace MyCompany.ECommerce.Sales.Orders;

[Layer("Domain")]
[ValueObject]
public readonly record struct OrderId : ValueObject<Guid>
{
    public Guid Value
    {
        get;
        init => field = value != Guid.Empty ? value : throw new DomainError("An order id cannot be empty.");
    }

    public OrderId(Guid value) => Value = value;

    public static OrderId New() => new(Guid.NewGuid());

    public static bool TryParse(string? text, out OrderId id) => ValueObjects.TryParse<OrderId, Guid>(text, out id);
}
