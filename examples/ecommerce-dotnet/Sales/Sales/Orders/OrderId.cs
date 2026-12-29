using NoesisVision.TechToolkit.Domain;

namespace MyCompany.ECommerce.Sales.Orders;

[Layer("Domain")]
[ValueObject]
internal readonly record struct OrderId : ValueObject<Guid>
{
    public Guid Value
    {
        get;
        init => field = value != Guid.Empty
            ? value
            : throw new FixableDomainError("An order id cannot be empty.", code: "empty-id");
    }

    public OrderId(Guid value) => Value = value;

    public static OrderId New() => new(Guid.CreateVersion7());

    public static bool TryParse(string? text, out OrderId id) => ValueObjects.TryParse<OrderId, Guid>(text, out id);

    public override string ToString() => Value.ToString();
}
