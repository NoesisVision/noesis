using System.Globalization;
using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Persistence.PostgreSql;

[TechnicalService]
internal static class Literals
{
    public static SqlExpression<T> Of<T>(T value) => new Literal<T>(Written(value));

    public static string Quoted(string text) =>
        text.Contains('\0')
            ? throw new DesignError("PostgreSQL cannot store the character NUL in a text.")
            : $"'{text.Replace("'", "''")}'";

    private static (string Text, string? Type) Written(object? value) => value switch
    {
        null => throw new DesignError("A constant cannot be null. Write Null, or IsNull() to compare."),
        string text => (Quoted(text), null),
        bool flag => (flag ? "true" : "false", null),
        int number => (Invariant(number), null),
        short number => (Invariant(number), "smallint"),
        long number => (Invariant(number), "bigint"),
        decimal number => (Invariant(number), "numeric"),
        double number when double.IsFinite(number) => (Invariant(number), "double precision"),
        double number => ($"'{Invariant(number)}'", "double precision"),
        float number => ($"'{Invariant(number)}'", "real"),
        Guid id => ($"'{id}'", "uuid"),
        DateTime { Kind: DateTimeKind.Unspecified } time => ($"'{Timestamp(time)}'", "timestamp"),
        DateTime time => ($"'{Timestamp(time.ToUniversalTime())}Z'", "timestamptz"),
        DateTimeOffset time => ($"'{Timestamp(time.UtcDateTime)}Z'", "timestamptz"),
        DateOnly date => ($"'{date.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture)}'", "date"),
        TimeOnly time => ($"'{time.ToString("HH:mm:ss.ffffff", CultureInfo.InvariantCulture)}'", "time"),
        TimeSpan time => ($"'{Hours(time)}'", "interval"),
        byte[] bytes => ($"'\\x{Convert.ToHexStringLower(bytes)}'", "bytea"),
        Jsonb jsonb => (Quoted(jsonb.Json), "jsonb"),
        Array array => ($"array[{string.Join(", ", array.Cast<object?>().Select(Element))}]", PostgresTypes.NameOf(array.GetType())),
        _ => throw new DesignError($"{value.GetType().Name} cannot be a constant in SQL. Pass it as a parameter: Param<…>(\"…\")."),
    };

    private static string Element(object? value) => value is null ? "null" : Written(value).Text;

    private static string Invariant(IFormattable number) => number.ToString(null, CultureInfo.InvariantCulture);

    private static string Timestamp(DateTime time) => time.ToString("yyyy-MM-dd HH:mm:ss.ffffff", CultureInfo.InvariantCulture);

    private static string Hours(TimeSpan time) => string.Create(CultureInfo.InvariantCulture,
        $"{(time < TimeSpan.Zero ? "-" : "")}{Math.Abs(time.Ticks / TimeSpan.TicksPerHour)}:{time:mm\\:ss\\.ffffff}");
}
