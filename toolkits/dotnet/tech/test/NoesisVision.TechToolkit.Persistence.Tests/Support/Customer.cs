using NoesisVision.TechToolkit.Domain;

namespace NoesisVision.TechToolkit.Persistence.Tests.Support;

/// <summary>An anemic entity in one table.</summary>
public sealed class Customer(Guid id) : RootEntity<Guid>(id)
{
    public required string Name { get; set; }
    public string? Email { get; set; }
}
