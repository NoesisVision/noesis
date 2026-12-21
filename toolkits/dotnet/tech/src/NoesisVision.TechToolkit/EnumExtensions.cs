using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit;

[TechnicalService]
public static class EnumExtensions
{
    /// <summary>Finds an enum member by name, ignoring case.</summary>
    public static T ToDomainModel<T>(this string value) where T : struct, Enum =>
        Enum.Parse<T>(value, ignoreCase: true);
}
