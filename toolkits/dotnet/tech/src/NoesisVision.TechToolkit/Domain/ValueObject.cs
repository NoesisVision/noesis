using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Domain;

/// <summary>Any <see cref="ValueObject{T}"/>, for code that does not know the type of its value.</summary>
[ValueObject]
public interface ValueObject
{
    object? Value { get; }
}

/// <summary>Wraps a single value, e.g. an id over a <see cref="Guid"/>.</summary>
[ValueObject]
public interface ValueObject<T> : ValueObject
{
    new T Value { get; init; }

    object? ValueObject.Value => Value;
}
