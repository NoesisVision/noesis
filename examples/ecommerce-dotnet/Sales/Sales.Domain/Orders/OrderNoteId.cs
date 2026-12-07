using MyCompany.ECommerce.TechnicalStuff.ValueObjects;
using NoesisVision.Annotations.Domain.DDD;

namespace MyCompany.ECommerce.Sales.Orders;

[DddValueObject]
public readonly record struct OrderNoteId(Guid Value) : ValueObject<Guid>
{
    public static OrderNoteId New() => new(Guid.NewGuid());
}
