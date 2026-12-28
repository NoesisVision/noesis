using NoesisVision.Annotations.Logical;
using NoesisVision.TechToolkit;
using NoesisVision.TechToolkit.Domain;

namespace MyCompany.ECommerce.Sales.Orders;

[Layer("Domain")]
[ValueObject]
public readonly record struct OrderNoteId : ValueObject<Guid>
{
    public Guid Value
    {
        get;
        init => field = value != Guid.Empty ? value : throw new DomainError("An order note id cannot be empty.");
    }

    public OrderNoteId(Guid value) => Value = value;

    public static OrderNoteId New() => new(Guid.NewGuid());

    public static bool TryParse(string? text, out OrderNoteId id) => ValueObjects.TryParse<OrderNoteId, Guid>(text, out id);
}
