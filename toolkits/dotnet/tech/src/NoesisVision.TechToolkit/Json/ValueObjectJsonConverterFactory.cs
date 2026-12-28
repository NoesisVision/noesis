using System.Text.Json;
using System.Text.Json.Serialization;
using NoesisVision.Annotations.Logical;
using NoesisVision.TechToolkit.Domain;

namespace NoesisVision.TechToolkit.Json;

/// <summary>
/// Writes a <see cref="ValueObject{T}"/> as its value, e.g. <c>"6f1b…"</c> and not <c>{ "value": "6f1b…" }</c>, and
/// reads it through its constructor that takes the value, so that its own checks run. A <see cref="DomainError"/> of
/// that constructor becomes a <see cref="JsonException"/> with the message of the error and the path of the member.
/// </summary>
[TechnicalService]
public sealed class ValueObjectJsonConverterFactory : JsonConverterFactory
{
    public override bool CanConvert(Type typeToConvert) => ValueTypeOf(typeToConvert) is not null;

    public override JsonConverter CreateConverter(Type typeToConvert, JsonSerializerOptions options) =>
        (JsonConverter)Activator.CreateInstance(
            typeof(ValueObjectJsonConverter<,>).MakeGenericType(typeToConvert, ValueTypeOf(typeToConvert)!))!;

    /// <summary>The type of the value that <paramref name="type"/> wraps, or null when it is no value object.</summary>
    public static Type? ValueTypeOf(Type type) =>
        type.GetInterfaces()
            .SingleOrDefault(contract => contract.IsGenericType && contract.GetGenericTypeDefinition() == typeof(ValueObject<>))
            ?.GetGenericArguments()[0];
}

[TechnicalService]
internal sealed class ValueObjectJsonConverter<TValueObject, TValue> : JsonConverter<TValueObject>
    where TValueObject : ValueObject<TValue>
{
    public override TValueObject Read(ref Utf8JsonReader reader, Type typeToConvert, JsonSerializerOptions options)
    {
        if (reader.TokenType == JsonTokenType.Null)
            throw new JsonException("A value is required.");

        var value = JsonSerializer.Deserialize<TValue>(ref reader, options)!;
        try
        {
            return ValueObjects.Create<TValueObject, TValue>(value);
        }
        catch (DomainError error)
        {
            throw new JsonException(error.Message, error);
        }
    }

    public override void Write(Utf8JsonWriter writer, TValueObject valueObject, JsonSerializerOptions options) =>
        JsonSerializer.Serialize(writer, valueObject.Value, options);
}
