using System.Text.Json.Serialization.Metadata;
using Microsoft.AspNetCore.OpenApi;
using Microsoft.OpenApi;
using NodaTime;
using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Api.Endpoints;

[TechnicalService]
internal sealed class NodaTimeSchemas : IOpenApiSchemaTransformer
{
    private static readonly Dictionary<Type, string?> Formats = new()
    {
        [typeof(Instant)] = "date-time",
        [typeof(OffsetDateTime)] = "date-time",
        [typeof(LocalDateTime)] = "date-time-local",
        [typeof(LocalDate)] = "date",
        [typeof(LocalTime)] = "time-local",
        [typeof(Period)] = "duration",
        [typeof(Duration)] = null,
    };

    public static bool Describes(Type type) => Formats.ContainsKey(type);

    private static string? FormatOf(Type type) => Formats.GetValueOrDefault(type);

    public Task TransformAsync(OpenApiSchema schema, OpenApiSchemaTransformerContext context, CancellationToken cancellationToken)
    {
        var type = context.JsonTypeInfo;
        if (Describes(Single(type.Type)))
            Describe(schema, type.Type, canBeNull: context.JsonPropertyInfo is { IsGetNullable: true });
        else if (type.ElementType is { } element && Describes(Single(element)))
        {
            if (type.Kind == JsonTypeInfoKind.Dictionary)
                schema.AdditionalProperties ??= Describe(new OpenApiSchema(), element);
            else
                schema.Items ??= Describe(new OpenApiSchema(), element);
        }

        return Task.CompletedTask;
    }

    private static OpenApiSchema Describe(OpenApiSchema schema, Type type, bool canBeNull = false)
    {
        var single = Single(type);
        schema.Type = canBeNull || single != type ? JsonSchemaType.String | JsonSchemaType.Null : JsonSchemaType.String;
        schema.Format = FormatOf(single);

        return schema;
    }

    private static Type Single(Type type) => Nullable.GetUnderlyingType(type) ?? type;
}
