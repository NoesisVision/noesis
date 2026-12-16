using NoesisVision.Annotations.Logical;
using NoesisVision.TechToolkit.Domain;

namespace MyCompany.ECommerce.Sales.Orders;

[Layer("Domain")]
[ValueObject]
public readonly record struct OrderNoteId(Guid Value) : ValueObject<Guid>
{
    public static OrderNoteId New() => new(Guid.NewGuid());
}
