using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit;

[TechnicalService]
public static class EnumExtensions
{
    /// <summary>Finds an enum member by name, ignoring case.</summary>
    public static T ToDomainModel<T>(this string value) where T : struct, Enum =>
        Enum.Parse<T>(value, ignoreCase: true);

    /// <summary>The name that the member's <see cref="StoredAsAttribute"/> gives it in the database.</summary>
    public static string ToStoredName<T>(this T member) where T : struct, Enum => StoredNames<T>.All.NameOf(member);

    /// <summary>
    /// The member whose <see cref="StoredAsAttribute"/> has exactly this name. Fails with <see cref="DesignError"/> when
    /// there is none, or when any member of the enum has no stored name.
    /// </summary>
    public static T FromStoredName<T>(this string storedName) where T : struct, Enum => StoredNames<T>.All.MemberOf(storedName);
}
