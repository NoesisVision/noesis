using MyCompany.ECommerce.TechnicalStuff.ValueObjects;
using NoesisVision.Annotations.Logical;

namespace MyCompany.ECommerce.Sales.Clients;

[Layer("Domain")]
[ValueObject]
public readonly record struct ClientId(Guid Value) : ValueObject<Guid>
{
    public static ClientId New() => new(Guid.NewGuid());

    public override string ToString() => $"Client: {Value}";
}
