using System.Text.Json.Serialization.Metadata;
using Microsoft.AspNetCore.OpenApi;
using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Api.Endpoints;

[TechnicalService]
internal static class SchemaIds
{
    public static string? WithNamespace(JsonTypeInfo type)
    {
        var single = Nullable.GetUnderlyingType(type.Type) ?? type.Type;
        if (NodaTimeSchemas.Describes(single))
            return null;

        return OpenApiOptions.CreateDefaultSchemaReferenceId(type) is { } id ? PrefixOf(single) + id : null;
    }

    private static string PrefixOf(Type type) =>
        type.DeclaringType is { } outer ? $"{PrefixOf(outer)}{outer.Name}." : type.Namespace is { } name ? $"{name}." : "";
}
