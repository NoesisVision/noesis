using System.Diagnostics.CodeAnalysis;
using System.Globalization;
using System.Linq.Expressions;
using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Domain;

/// <summary>Reads value objects from text, e.g. from a route or a query string.</summary>
[TechnicalService]
public static class ValueObjects
{
    /// <summary>
    /// Parses the value of <typeparamref name="TValueObject"/> from <paramref name="text"/> and calls its constructor
    /// that takes the value, so that its own checks run. False when the text is no value, or when the constructor
    /// refuses the value with a <see cref="DomainError"/>. A value object gives minimal APIs a static <c>TryParse</c>
    /// of its own that calls this one: <c>TryParse(string? text, out OrderId id) =&gt; ValueObjects.TryParse&lt;OrderId,
    /// Guid&gt;(text, out id)</c>. Then an endpoint takes the value object from its route or its query string, and a
    /// value it refuses is a 400.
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
        catch (DomainError)
        {
            return false;
        }
    }

    /// <summary>Calls the constructor of <typeparamref name="TValueObject"/> that takes the value.</summary>
    internal static TValueObject Create<TValueObject, TValue>(TValue value) where TValueObject : ValueObject<TValue> =>
        Constructor<TValueObject, TValue>.Create(value);

    private static class Constructor<TValueObject, TValue> where TValueObject : ValueObject<TValue>
    {
        public static readonly Func<TValue, TValueObject> Create = ThatTakesTheValue();

        private static Func<TValue, TValueObject> ThatTakesTheValue()
        {
            var constructor = typeof(TValueObject).GetConstructor([typeof(TValue)])
                ?? throw new NotSupportedException(
                    $"{typeof(TValueObject).Name} needs a public constructor that takes its {typeof(TValue).Name} value.");
            var value = Expression.Parameter(typeof(TValue));

            return Expression.Lambda<Func<TValue, TValueObject>>(Expression.New(constructor, value), value).Compile();
        }
    }
}
