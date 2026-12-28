using System.Reflection;
using System.Text.Json.Serialization.Metadata;
using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Api.Endpoints;

[TechnicalService]
internal static class RequiredStructMembers
{
    public static void RequireTheParametersOfItsConstructor(JsonTypeInfo type)
    {
        if (type.Kind != JsonTypeInfoKind.Object || !type.Type.IsValueType)
            return;

        if (type.Type.GetConstructors() is not [var constructor] || constructor.GetParameters() is [])
            return;

        var required = constructor.GetParameters()
            .Where(parameter => !parameter.HasDefaultValue)
            .Select(parameter => parameter.Name)
            .ToHashSet(StringComparer.Ordinal);

        foreach (var property in type.Properties)
            if (property.AttributeProvider is MemberInfo member && required.Contains(member.Name))
                property.IsRequired = true;
    }
}
