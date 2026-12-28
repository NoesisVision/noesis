using NoesisVision.TechToolkit.Domain;

namespace NoesisVision.TechToolkit.Api.Tests.Support;

public readonly record struct CustomerId : ValueObject<Guid>
{
    public CustomerId(Guid value) => Value = value;

    public static bool TryParse(string? text, out CustomerId id) => ValueObjects.TryParse<CustomerId, Guid>(text, out id);

    public Guid Value
    {
        get;
        init => field = value != Guid.Empty ? value : throw new FixableDomainError("A customer id cannot be empty.", "empty-id");
    }
}
