using System.Text.RegularExpressions;
using NodaTime;
using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Persistence.PostgreSql;

[TechnicalService]
internal static partial class PostgresTypes
{
    private static readonly Dictionary<Type, string> Names = new()
    {
        [typeof(bool)] = "boolean",
        [typeof(short)] = "smallint",
        [typeof(int)] = "int",
        [typeof(long)] = "bigint",
        [typeof(float)] = "real",
        [typeof(double)] = "double precision",
        [typeof(decimal)] = "numeric",
        [typeof(string)] = "text",
        [typeof(Guid)] = "uuid",
        [typeof(DateTime)] = "timestamptz",
        [typeof(DateTimeOffset)] = "timestamptz",
        [typeof(DateOnly)] = "date",
        [typeof(TimeOnly)] = "time",
        [typeof(TimeSpan)] = "interval",
        [typeof(Instant)] = "timestamptz",
        [typeof(LocalDateTime)] = "timestamp",
        [typeof(LocalDate)] = "date",
        [typeof(LocalTime)] = "time",
        [typeof(Period)] = "interval",
        [typeof(Duration)] = "interval",
        [typeof(byte[])] = "bytea",
        [typeof(Jsonb)] = "jsonb",
        [typeof(TextSearchVector)] = "tsvector",
        [typeof(TextSearchQuery)] = "tsquery",
    };

    public static string NameOf(Type type)
    {
        if (Names.TryGetValue(type, out var name)) return name;
        if (type.IsArray) return $"{NameOf(type.GetElementType()!)}[]";
        throw new DesignError($"{type.Name} has no PostgreSQL type of its own. Name the type: Cast<{type.Name}>(\"…\").");
    }

    public static string Checked(string type) =>
        TypeName().IsMatch(type) ? type : throw new DesignError($"'{type}' is not the name of a PostgreSQL type.");

    private const string FurtherWords =
        "( (character|varying|precision|with|without|time|zone|year|month|day|hour|minute|second|to))*";

    [GeneratedRegex(
        $"""\A(\w+|"[^"\0]+")(\.(\w+|"[^"\0]+"))*{FurtherWords}(\(\d+(, ?-?\d+)?\))?{FurtherWords}(\[\])*\z""",
        RegexOptions.IgnoreCase | RegexOptions.CultureInvariant)]
    private static partial Regex TypeName();
}
