using System.Text;
using NoesisVision.Annotations.Logical;
using NoesisVision.TechToolkit.Validation;

namespace NoesisVision.TechToolkit.Errors;

[TechnicalService]
internal static class LoggedText
{
    private const int MaxLength = 500;

    /// <summary>The start of a text that a client may have written, without characters that would forge or hide a part of the log.</summary>
    public static string Of(string text)
    {
        var start = text.Length <= MaxLength ? text : $"{text.AsSpan(0, MaxLength)}…";
        return string.Concat(start.EnumerateRunes().Select(character =>
            UnseenCharacters.Has(character) ? Rune.ReplacementChar : character));
    }
}
