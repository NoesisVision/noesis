using NoesisVision.Annotations.Logical;
using NoesisVision.TechToolkit;
using NoesisVision.TechToolkit.Domain;

namespace MyCompany.ECommerce.Sales.Clients;

[Layer("Domain")]
[ValueObject]
public readonly record struct ClientId : ValueObject<Guid>
{
    public Guid Value
    {
        get;
        init => field = value != Guid.Empty ? value : throw new DomainError("A client id cannot be empty.");
    }

    public ClientId(Guid value) => Value = value;

    public static ClientId New() => new(Guid.NewGuid());

    public static bool TryParse(string? text, out ClientId id) => ValueObjects.TryParse<ClientId, Guid>(text, out id);

    public override string ToString() => $"Client: {Value}";
}
