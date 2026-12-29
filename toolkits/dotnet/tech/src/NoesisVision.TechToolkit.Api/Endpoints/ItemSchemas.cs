using System.Text.Json.Serialization.Metadata;
using Microsoft.AspNetCore.OpenApi;
using Microsoft.OpenApi;
using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Api.Endpoints;

/// <summary>
/// Describes the items of a list and the values of a dictionary when they have a JSON converter of their own, as a value
/// object and an enum do. ASP.NET leaves them out.
/// </summary>
[TechnicalService]
internal sealed class ItemSchemas : IOpenApiSchemaTransformer
{
    public async Task TransformAsync(OpenApiSchema schema, OpenApiSchemaTransformerContext context, CancellationToken cancellationToken)
    {
        var type = context.JsonTypeInfo;
        if (type.Kind == JsonTypeInfoKind.Enumerable)
            schema.Items ??= await SchemaOf(type.ElementType!, context, cancellationToken);
        else if (type.Kind == JsonTypeInfoKind.Dictionary)
            schema.AdditionalProperties ??= await SchemaOf(type.ElementType!, context, cancellationToken);
    }

    private static async Task<OpenApiSchema> SchemaOf(Type item, OpenApiSchemaTransformerContext context, CancellationToken cancellationToken)
    {
        var schema = await context.GetOrCreateSchemaAsync(item, parameterDescription: null, cancellationToken);

        return Nullable.GetUnderlyingType(item) is null || schema.Type?.HasFlag(JsonSchemaType.Null) == true
            ? schema
            : new OpenApiSchema { OneOf = [new OpenApiSchema { Type = JsonSchemaType.Null }, schema] };
    }
}
