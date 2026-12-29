using System.Collections.Frozen;
using System.Text.Json;
using System.Text.Json.Serialization;
using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Api.Endpoints;

[TechnicalService]
internal sealed class EnumMemberJsonConverterFactory : JsonConverterFactory
{
    private static readonly JsonStringEnumConverter ByName = new(allowIntegerValues: false);

    public override bool CanConvert(Type typeToConvert) => typeToConvert.IsEnum;

    public override JsonConverter CreateConverter(Type typeToConvert, JsonSerializerOptions options) =>
        (JsonConverter)Activator.CreateInstance(
            typeof(EnumMemberJsonConverter<>).MakeGenericType(typeToConvert), ByName.CreateConverter(typeToConvert, options))!;
}

[TechnicalService]
internal sealed class EnumMemberJsonConverter<TEnum>(JsonConverter byName) : JsonConverter<TEnum>
    where TEnum : struct, Enum
{
    private static readonly FrozenSet<string> Members =
        EnumNames.InJson(typeof(TEnum)).ToFrozenSet(StringComparer.OrdinalIgnoreCase);

    private readonly JsonConverter<TEnum> _byName = (JsonConverter<TEnum>)byName;

    public override TEnum Read(ref Utf8JsonReader reader, Type typeToConvert, JsonSerializerOptions options) =>
        _byName.Read(ref RequireOneMember(ref reader), typeToConvert, options);

    public override void Write(Utf8JsonWriter writer, TEnum value, JsonSerializerOptions options) =>
        _byName.Write(writer, value, options);

    public override TEnum ReadAsPropertyName(ref Utf8JsonReader reader, Type typeToConvert, JsonSerializerOptions options) =>
        _byName.ReadAsPropertyName(ref RequireOneMember(ref reader), typeToConvert, options);

    public override void WriteAsPropertyName(Utf8JsonWriter writer, TEnum value, JsonSerializerOptions options) =>
        _byName.WriteAsPropertyName(writer, value, options);

    private static ref Utf8JsonReader RequireOneMember(ref Utf8JsonReader reader)
    {
        if (reader.TokenType is JsonTokenType.String or JsonTokenType.PropertyName && !Members.Contains(reader.GetString()!))
            throw new JsonException($"The text is not the name of one member of {typeof(TEnum).Name}.");

        return ref reader;
    }
}
