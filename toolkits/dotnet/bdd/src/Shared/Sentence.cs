using NoesisVision.Annotations.Logical;
using System.Collections.Generic;
using System.Linq;
using System.Text;

namespace NoesisVision.BddToolkit.Shared;

[DomainService]
internal static class Sentence
{
    public static string FromIdentifier(string identifier)
    {
        var words = new List<string>();
        var word = new StringBuilder();
        for (var i = 0; i < identifier.Length; i++)
        {
            if (identifier[i] == '_')
            {
                Flush();
                continue;
            }

            if (word.Length > 0 && StartsWord(identifier, i)) Flush();
            word.Append(identifier[i]);
        }

        Flush();
        return string.Join(" ", words.Select((each, index) => index == 0 || IsCapitalRun(each) ? each : each.ToLowerInvariant()));

        void Flush()
        {
            if (word.Length == 0) return;
            words.Add(word.ToString());
            word.Clear();
        }
    }

    private static bool StartsWord(string identifier, int at)
    {
        var current = identifier[at];
        var previous = identifier[at - 1];
        if (char.IsDigit(current)) return char.IsLetter(previous);
        if (!char.IsUpper(current)) return false;
        if (char.IsLower(previous) || char.IsDigit(previous)) return true;
        return char.IsUpper(previous) && at + 1 < identifier.Length && char.IsLower(identifier[at + 1]);
    }

    private static bool IsCapitalRun(string word) => word.Length > 1 && !word.Any(char.IsLower);
}
