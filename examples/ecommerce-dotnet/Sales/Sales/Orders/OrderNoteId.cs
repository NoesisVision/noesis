using NoesisVision.TechToolkit.Domain;

namespace MyCompany.ECommerce.Sales.Orders;

[Layer("Domain")]
[ValueObject]
internal readonly record struct OrderNoteId : ValueObject<Guid>
{
    public Guid Value
    {
        get;
        init => field = value != Guid.Empty
            ? value
            : throw new FixableDomainError("An order note id cannot be empty.", code: "empty-id");
    }

    public OrderNoteId(Guid value) => Value = value;

    public static OrderNoteId New() => new(Guid.NewGuid());

    public static bool TryParse(string? text, out OrderNoteId id) => ValueObjects.TryParse<OrderNoteId, Guid>(text, out id);

    public override string ToString() => Value.ToString();
}
