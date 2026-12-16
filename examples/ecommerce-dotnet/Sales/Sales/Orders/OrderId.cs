using NoesisVision.Annotations.Logical;
using NoesisVision.TechToolkit.Domain;

namespace MyCompany.ECommerce.Sales.Orders;

[Layer("Domain")]
[ValueObject]
public readonly record struct OrderId(Guid Value) : ValueObject<Guid>
{
    public static OrderId New() => new(Guid.NewGuid());
}