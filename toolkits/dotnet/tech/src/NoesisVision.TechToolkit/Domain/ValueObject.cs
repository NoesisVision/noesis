using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Domain;

/// <summary>
/// A value object that wraps one value of a primitive type, such as an id over a
/// <see cref="Guid"/>.
/// </summary>
[ValueObject]
public interface ValueObject<T>
{
    T Value { get; init; }
}
