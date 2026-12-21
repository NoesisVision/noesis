using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Domain;

/// <summary>Wraps a single value, e.g. an id over a <see cref="Guid"/>.</summary>
[ValueObject]
public interface ValueObject<T>
{
    T Value { get; init; }
}
