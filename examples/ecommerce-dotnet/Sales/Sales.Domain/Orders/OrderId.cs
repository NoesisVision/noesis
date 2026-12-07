using MyCompany.ECommerce.TechnicalStuff.ValueObjects;
using NoesisVision.Annotations.Domain.DDD;

namespace MyCompany.ECommerce.Sales.Orders;

[DddValueObject]
public readonly record struct OrderId(Guid Value) : ValueObject<Guid>
{
    public static OrderId New() => new(Guid.NewGuid());
}