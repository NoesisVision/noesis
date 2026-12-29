using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Domain;

/// <summary>Entities of the same type with the same id are equal.</summary>
[Entity]
public abstract class Entity<TId>(TId id) : IEquatable<Entity<TId>>
    where TId : IEquatable<TId>
{
    public TId Id { get; } = id;

    public bool Equals(Entity<TId>? other) =>
        other is not null &&
        GetType() == other.GetType() &&
        Id.Equals(other.Id);

    public override bool Equals(object? obj) => obj is Entity<TId> other && Equals(other);

    public override int GetHashCode() => HashCode.Combine(GetType(), Id);
}
