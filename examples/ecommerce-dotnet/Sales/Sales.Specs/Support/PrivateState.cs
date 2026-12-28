using System.Collections;
using System.Globalization;
using System.Reflection;
using NodaTime;
using NodaTime.Text;

namespace MyCompany.ECommerce.Sales.Specs.Support;

/// <summary>Reads the fields of an object as text, to compare roots that do not show their state.</summary>
internal static class PrivateState
{
    public static string Of(object? value) => value switch
    {
        null => "null",
        string text => text,
        Instant time => InstantPattern.ExtendedIso.Format(time),
        IFormattable simple => simple.ToString(null, CultureInfo.InvariantCulture),
        IEnumerable items => $"[{string.Join(", ", items.Cast<object?>().Select(Of))}]",
        _ => $"{value.GetType().Name}({string.Join(", ", FieldsOf(value.GetType()).Select(field => Of(field.GetValue(value))))})",
    };

    // Fields of the type itself: the new state changes, a field of the base class, are not state.
    private static FieldInfo[] FieldsOf(Type type) =>
        type.GetFields(BindingFlags.Instance | BindingFlags.Public | BindingFlags.NonPublic | BindingFlags.DeclaredOnly);
}
