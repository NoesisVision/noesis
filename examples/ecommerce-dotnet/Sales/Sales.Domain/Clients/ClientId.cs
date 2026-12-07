using MyCompany.ECommerce.TechnicalStuff.ValueObjects;
using NoesisVision.Annotations.Domain.DDD;

namespace MyCompany.ECommerce.Sales.Clients;

[DddValueObject]
public readonly record struct ClientId(Guid Value) : ValueObject<Guid>
{
    public static ClientId New() => new(Guid.NewGuid());

    public override string ToString() => $"Client: {Value}";
}
