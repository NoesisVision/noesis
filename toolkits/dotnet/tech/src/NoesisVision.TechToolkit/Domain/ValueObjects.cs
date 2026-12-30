using System.Diagnostics.CodeAnalysis;
using System.Globalization;
using System.Linq.Expressions;
using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Domain;

/// <summary>Creates value objects from their values.</summary>
[TechnicalService]
public static class ValueObjects
{
    /// <summary>
    /// Parses the value of <typeparamref name="TValueObject"/> from <paramref name="text"/>, in the invariant culture, and
    /// calls the constructor that takes the value. False when the text cannot be parsed, or when the constructor refuses
    /// the value with an <see cref="InvalidValueError"/>.
    /// </summary>
    public static bool TryParse<TValueObject, TValue>(string? text, [MaybeNullWhen(false)] out TValueObject valueObject)
        where TValueObject : ValueObject<TValue>
        where TValue : IParsable<TValue>
    {
        valueObject = default;
        if (!TValue.TryParse(text, CultureInfo.InvariantCulture, out var value))
            return false;

        try
        {
            valueObject = Constructor<TValueObject, TValue>.Create(value);
            return true;
        }
        catch (InvalidValueError)
        {
            return false;
        }
    }

    /// <summary>The value that a value object wraps. Anything else is its own value.</summary>
    internal static object? ValueOf(object? value) => value is ValueObject valueObject ? valueObject.Value : value;

    /// <summary>Calls the constructor of <typeparamref name="TValueObject"/> that takes the value.</summary>
    internal static TValueObject Create<TValueObject, TValue>(TValue value) where TValueObject : ValueObject<TValue> =>
        Constructor<TValueObject, TValue>.Create(value);

    private static class Constructor<TValueObject, TValue> where TValueObject : ValueObject<TValue>
    {
        private static readonly Func<TValue, TValueObject>? Compiled = Compile();

        public static Func<TValue, TValueObject> Create => Compiled ?? throw new DesignError(
            $"{typeof(TValueObject).Name} needs a public constructor that takes its {typeof(TValue).Name} value.");

        private static Func<TValue, TValueObject>? Compile()
        {
            if (typeof(TValueObject).GetConstructor([typeof(TValue)]) is not { } constructor)
                return null;

            var value = Expression.Parameter(typeof(TValue));
            return Expression.Lambda<Func<TValue, TValueObject>>(Expression.New(constructor, value), value).Compile();
        }
    }
}
