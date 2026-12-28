using System.Text.Json.Serialization.Metadata;
using Microsoft.AspNetCore.OpenApi;
using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Api.Endpoints;

[TechnicalService]
internal static class SchemaIds
{
    public static string? WithNamespace(JsonTypeInfo type) =>
        OpenApiOptions.CreateDefaultSchemaReferenceId(type) is { } id ? PrefixOf(Nullable.GetUnderlyingType(type.Type) ?? type.Type) + id : null;

    private static string PrefixOf(Type type) =>
        type.DeclaringType is { } outer ? $"{PrefixOf(outer)}{outer.Name}." : type.Namespace is { } name ? $"{name}." : "";
}
