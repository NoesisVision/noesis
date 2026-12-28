using System.Globalization;
using System.Text;
using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Validation;

[TechnicalService]
internal static class UnseenCharacters
{
    private static readonly Rune ZeroWidthNonJoiner = new('\u200C');

    private static readonly Rune ZeroWidthJoiner = new('\u200D');

    /// <summary>The two joiners are let through: Persian, the scripts of India and emoji are written with them.</summary>
    public static bool Has(Rune character) =>
        Rune.GetUnicodeCategory(character) is UnicodeCategory.Control or UnicodeCategory.Format
            or UnicodeCategory.LineSeparator or UnicodeCategory.ParagraphSeparator
        && character != ZeroWidthNonJoiner
        && character != ZeroWidthJoiner;
}
