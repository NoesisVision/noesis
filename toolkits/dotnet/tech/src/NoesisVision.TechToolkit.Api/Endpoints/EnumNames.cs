using System.Reflection;
using System.Text.Json.Serialization;
using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Api.Endpoints;

[TechnicalService]
internal static class EnumNames
{
    /// <summary>The names of the members, or those that <see cref="JsonStringEnumMemberNameAttribute"/> gives them.</summary>
    public static IEnumerable<string> InJson(Type type) => Enum.GetNames(type).Select(member => InJson(type, member));

    /// <summary>ASP.NET reads a parameter by the names of the members only.</summary>
    public static void RequireSameInJson(Type type)
    {
        if (Enum.GetNames(type).FirstOrDefault(member => InJson(type, member) != member) is { } renamed)
            throw new DesignError(
                $"{type.Name}.{renamed} has another name in JSON, which ASP.NET does not read from a parameter. Rename the member.");
    }

    private static string InJson(Type type, string member) =>
        type.GetField(member)!.GetCustomAttribute<JsonStringEnumMemberNameAttribute>()?.Name ?? member;
}
