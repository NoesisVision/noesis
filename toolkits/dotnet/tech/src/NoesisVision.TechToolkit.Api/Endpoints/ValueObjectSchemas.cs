using Microsoft.AspNetCore.OpenApi;
using Microsoft.OpenApi;
using NoesisVision.Annotations.Logical;
using NoesisVision.TechToolkit.Json;

namespace NoesisVision.TechToolkit.Api.Endpoints;

/// <summary>Describes a value object as the value it wraps, which is what JSON has in its place.</summary>
[TechnicalService]
internal sealed class ValueObjectSchemas : IOpenApiSchemaTransformer
{
    public async Task TransformAsync(OpenApiSchema schema, OpenApiSchemaTransformerContext context, CancellationToken cancellationToken)
    {
        // One of null and the value object, which has its own schema.
        if (schema.OneOf is { Count: > 0 })
            return;

        var type = Nullable.GetUnderlyingType(context.JsonTypeInfo.Type) ?? context.JsonTypeInfo.Type;
        if (ValueObjectJsonConverterFactory.ValueTypeOf(type) is not { } wrapped)
            return;

        var value = await context.GetOrCreateSchemaAsync(wrapped, parameterDescription: null, cancellationToken);
        schema.Properties = value.Properties;
        schema.Required = value.Required;
        schema.Type = value.Type;
        schema.Format = value.Format;
        schema.Pattern = value.Pattern;
        schema.Enum = value.Enum;
        schema.Items = value.Items;
        schema.AdditionalProperties = value.AdditionalProperties;
    }
}
