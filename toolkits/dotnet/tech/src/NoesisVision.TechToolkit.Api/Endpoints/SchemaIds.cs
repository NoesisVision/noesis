using System.Text.Json.Serialization.Metadata;
using Microsoft.AspNetCore.OpenApi;
using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Api.Endpoints;

[TechnicalService]
internal static class SchemaIds
{
    /// <summary>
    /// <c>Shop.Ordering.PlaceOrder</c>, and <c>Shop.PageOfShop.Ordering.Order</c> for a generic type. Null describes the
    /// type where it is used.
    /// </summary>
    public static string? WithNamespace(JsonTypeInfo type)
    {
        var single = Nullable.GetUnderlyingType(type.Type) ?? type.Type;
        if (NodaTimeSchemas.Describes(single) || HasAnAnonymousType(single))
            return null;

        return OpenApiOptions.CreateDefaultSchemaReferenceId(type) is null ? null : NameOf(single);
    }

    private static string NameOf(Type type)
    {
        if (type.IsArray)
            return $"{NameOf(type.GetElementType()!)}Array";

        var name = PrefixOf(type) + type.Name.Split('`')[0];
        return type.IsGenericType ? $"{name}Of{string.Join("And", type.GetGenericArguments().Select(NameOf))}" : name;
    }

    private static string PrefixOf(Type type) =>
        type.DeclaringType is { } outer ? $"{PrefixOf(outer)}{outer.Name.Split('`')[0]}." : type.Namespace is { } name ? $"{name}." : "";

    // Two anonymous types can differ only in the names of their members, which their own names do not show.
    private static bool HasAnAnonymousType(Type type) =>
        type.Name.StartsWith('<')
        || type.IsArray && HasAnAnonymousType(type.GetElementType()!)
        || type.GetGenericArguments().Any(HasAnAnonymousType);
}
