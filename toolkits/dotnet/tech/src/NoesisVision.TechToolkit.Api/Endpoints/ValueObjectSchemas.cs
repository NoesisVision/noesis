using Microsoft.AspNetCore.OpenApi;
using Microsoft.OpenApi;
using NoesisVision.Annotations.Logical;
using NoesisVision.TechToolkit.Json;

namespace NoesisVision.TechToolkit.Api.Endpoints;

[TechnicalService]
internal sealed class ValueObjectSchemas : IOpenApiSchemaTransformer
{
    public Task TransformAsync(OpenApiSchema schema, OpenApiSchemaTransformerContext context, CancellationToken cancellationToken)
    {
        if (ValueObjectJsonConverterFactory.ValueTypeOf(context.JsonTypeInfo.Type) is { } value)
        {
            schema.Properties?.Clear();
            schema.Required?.Clear();
            (schema.Type, schema.Format) = SchemaOf(value);
        }

        return Task.CompletedTask;
    }

    private static (JsonSchemaType, string?) SchemaOf(Type value) => value switch
    {
        _ when value == typeof(Guid) => (JsonSchemaType.String, "uuid"),
        _ when value == typeof(string) => (JsonSchemaType.String, null),
        _ when value == typeof(int) => (JsonSchemaType.Integer, "int32"),
        _ when value == typeof(long) => (JsonSchemaType.Integer, "int64"),
        _ when value == typeof(decimal) => (JsonSchemaType.Number, "double"),
        _ when value == typeof(DateOnly) => (JsonSchemaType.String, "date"),
        _ when value == typeof(DateTimeOffset) => (JsonSchemaType.String, "date-time"),
        _ => (JsonSchemaType.String, NodaTimeSchemas.FormatOf(value))
    };
}
