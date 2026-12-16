using MyCompany.ECommerce.TechnicalStuff.ValueObjects;
using NoesisVision.Annotations.Logical;

namespace MyCompany.ECommerce.Sales.Orders;

[Layer("Domain")]
[ValueObject]
public readonly record struct OrderNoteId(Guid Value) : ValueObject<Guid>
{
    public static OrderNoteId New() => new(Guid.NewGuid());
}
