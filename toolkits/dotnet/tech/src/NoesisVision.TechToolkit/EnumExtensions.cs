using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit;

[TechnicalService]
public static class EnumExtensions
{
    /// <summary>The name that the member's <see cref="StoredAsAttribute"/> gives it in the database.</summary>
    public static string ToStoredName<T>(this T member) where T : struct, Enum => StoredNames<T>.All.NameOf(member);

    /// <summary>
    /// The member whose <see cref="StoredAsAttribute"/> has exactly this name. Fails with <see cref="CorruptedDataError"/>
    /// when there is none, and with <see cref="DesignError"/> when any member of the enum has no stored name.
    /// </summary>
    public static T FromStoredName<T>(this string storedName) where T : struct, Enum => StoredNames<T>.All.MemberOf(storedName);
}
