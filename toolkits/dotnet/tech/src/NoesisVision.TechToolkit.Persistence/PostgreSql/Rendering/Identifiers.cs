using System.Text.Json;
using System.Text.RegularExpressions;
using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Persistence.PostgreSql;

[TechnicalService]
internal static partial class Identifiers
{
    private static readonly HashSet<string> Reserved =
    [
        .. """
           all analyse analyze and any array as asc asymmetric authorization binary both case cast check collate collation
           column concurrently constraint create cross current_catalog current_date current_role current_schema current_time
           current_timestamp current_user default deferrable desc distinct do else end except false fetch for foreign freeze
           from full grant group having ilike in initially inner intersect into is isnull join lateral leading left like
           limit localtime localtimestamp natural not notnull null offset on only or order outer overlaps placing primary
           references returning right select session_user similar some symmetric system_user table tablesample then to
           trailing true union unique user using variadic verbose when where window with
           """.Split((char[]?)null, StringSplitOptions.RemoveEmptyEntries)
    ];

    public static string Exact(string name) =>
        LowerCase().IsMatch(name) && !Reserved.Contains(name) ? name : Quoted(name);

    public static string CaseInsensitive(string name) =>
        AnyCase().IsMatch(name) && !Reserved.Contains(name.ToLowerInvariant()) ? name : Quoted(name.ToLowerInvariant());

    public static string FromProperty(string property) => Exact(JsonNamingPolicy.SnakeCaseLower.ConvertName(property));

    public static string Parameter(string name) =>
        AnyCase().IsMatch(name) ? $"@{name}" : throw new DesignError($"'{name}' cannot be the name of a parameter.");

    private static string Quoted(string name) =>
        name.Length > 0 && !name.Contains('\0')
            ? $"\"{name.Replace("\"", "\"\"")}\""
            : throw new DesignError("A name in SQL has at least one character and no NUL.");

    [GeneratedRegex(@"\A[a-z_][a-z0-9_]*\z")]
    private static partial Regex LowerCase();

    [GeneratedRegex(@"\A[A-Za-z_][A-Za-z0-9_]*\z")]
    private static partial Regex AnyCase();
}
