using System.Text.Json;
using System.Text.Json.Serialization;
using NoesisVision.Annotations.Logical;
using NoesisVision.TechToolkit.Domain;

namespace NoesisVision.TechToolkit.Json;

/// <summary>
/// Writes a <see cref="ValueObject{T}"/> as its value, e.g. <c>"6f1b…"</c> and not <c>{ "value": "6f1b…" }</c>, and
/// reads it through its constructor that takes the value, so that its own checks run. An <see cref="InvalidValueError"/> of
/// that constructor becomes a <see cref="JsonException"/> with the message of the error and the path of the member.
/// <para>
/// A value object can be the key of a dictionary when its value can. A wrapped number is always written and read as a
/// number, whatever <see cref="JsonSerializerOptions.NumberHandling"/> says.
/// </para>
/// </summary>
[TechnicalService]
public sealed class ValueObjectJsonConverterFactory : JsonConverterFactory
{
    public override bool CanConvert(Type typeToConvert) => ValueTypeOf(typeToConvert) is not null;

    public override JsonConverter CreateConverter(Type typeToConvert, JsonSerializerOptions options)
    {
        var value = ValueTypeOf(typeToConvert)!;

        return (JsonConverter)Activator.CreateInstance(
            typeof(ValueObjectJsonConverter<,>).MakeGenericType(typeToConvert, value), options.GetConverter(value))!;
    }

    /// <summary>The type of the value that <paramref name="type"/> wraps, or null when it is no value object.</summary>
    public static Type? ValueTypeOf(Type type) =>
        type.GetInterfaces()
            .SingleOrDefault(contract => contract.IsGenericType && contract.GetGenericTypeDefinition() == typeof(ValueObject<>))
            ?.GetGenericArguments()[0];
}

[TechnicalService]
internal sealed class ValueObjectJsonConverter<TValueObject, TValue>(JsonConverter<TValue> value) : JsonConverter<TValueObject>
    where TValueObject : ValueObject<TValue>
{
    public override TValueObject Read(ref Utf8JsonReader reader, Type typeToConvert, JsonSerializerOptions options) =>
        reader.TokenType == JsonTokenType.Null
            ? throw new JsonException("A value is required.")
            : Created(value.Read(ref reader, typeof(TValue), options)!);

    public override void Write(Utf8JsonWriter writer, TValueObject valueObject, JsonSerializerOptions options) =>
        value.Write(writer, valueObject.Value, options);

    public override TValueObject ReadAsPropertyName(ref Utf8JsonReader reader, Type typeToConvert, JsonSerializerOptions options) =>
        Created(value.ReadAsPropertyName(ref reader, typeof(TValue), options));

    public override void WriteAsPropertyName(Utf8JsonWriter writer, TValueObject valueObject, JsonSerializerOptions options) =>
        value.WriteAsPropertyName(writer, valueObject.Value!, options);

    private static TValueObject Created(TValue value)
    {
        try
        {
            return ValueObjects.Create<TValueObject, TValue>(value);
        }
        catch (InvalidValueError error)
        {
            throw new JsonException(error.Message, error);
        }
    }
}
