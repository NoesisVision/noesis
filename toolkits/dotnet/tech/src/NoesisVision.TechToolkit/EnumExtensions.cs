using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit;

[TechnicalService]
public static class EnumExtensions
{
    /// <summary>
    /// The member of <typeparamref name="T"/> that <paramref name="value"/> names, in any case,
    /// as a command or a query carries it. A name that is no member throws
    /// <see cref="ArgumentException"/>.
    /// </summary>
    public static T ToDomainModel<T>(this string value) where T : struct, Enum =>
        Enum.Parse<T>(value, ignoreCase: true);
}
