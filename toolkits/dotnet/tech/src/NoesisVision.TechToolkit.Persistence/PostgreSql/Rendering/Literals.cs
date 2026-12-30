using System.Globalization;
using NodaTime;
using NodaTime.Text;
using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Persistence.PostgreSql;

[TechnicalService]
internal static class Literals
{
    private static readonly LocalDateTimePattern DateAndTime = LocalDateTimePattern.CreateWithInvariantCulture("yyyy-MM-dd HH:mm:ss.ffffff");

    private static readonly LocalDatePattern Date = LocalDatePattern.CreateWithInvariantCulture("yyyy-MM-dd");

    private static readonly LocalTimePattern Time = LocalTimePattern.CreateWithInvariantCulture("HH:mm:ss.ffffff");

    private static readonly DurationPattern TotalHours = DurationPattern.CreateWithInvariantCulture("-H:mm:ss.ffffff");

    public static SqlExpression<T> Of<T>(T value) => new Literal<T>(Written(value));

    public static string Quoted(string text) =>
        text.Contains('\0')
            ? throw new DesignError("PostgreSQL cannot store the character NUL in a text.")
            : text.Contains('\\')
                ? $"E'{text.Replace(@"\", @"\\").Replace("'", "''")}'"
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
        DateTime time => ($"'{TimestampInUtc(time)}'", "timestamptz"),
        DateTimeOffset time => ($"'{TimestampInUtc(time.UtcDateTime)}'", "timestamptz"),
        DateOnly date => ($"'{DateOf(date)}'", "date"),
        TimeOnly time => ($"'{time.ToString("HH:mm:ss.ffffff", CultureInfo.InvariantCulture)}'", "time"),
        TimeSpan time => ($"'{Hours(time)}'", "interval"),
        Instant time => ($"'{Timestamp(time)}'", "timestamptz"),
        LocalDateTime time => ($"'{Timestamp(time)}'", "timestamp"),
        LocalDate date => ($"'{DateOf(date)}'", "date"),
        LocalTime time => ($"'{Time.Format(time)}'", "time"),
        Period period => ($"'{Units(period)}'", "interval"),
        Duration duration => ($"'{TotalHours.Format(duration)}'", "interval"),
        byte[] bytes => (Quoted($@"\x{Convert.ToHexStringLower(bytes)}"), "bytea"),
        Jsonb jsonb => (Quoted(jsonb.Json), "jsonb"),
        Array array => ($"array[{string.Join(", ", array.Cast<object?>().Select(Element))}]", PostgresTypes.NameOf(array.GetType())),
        _ => throw new DesignError($"{value.GetType().Name} cannot be a constant in SQL. Pass it as a parameter: Param<…>(\"…\")."),
    };

    private static string Element(object? value) => value is null ? "null" : Written(value).Text;

    private static string Invariant(IFormattable number) => number.ToString(null, CultureInfo.InvariantCulture);

    private static string Timestamp(DateTime time) => InfinityOf(time) ?? DateAndTimeOf(time);

    private static string TimestampInUtc(DateTime time) => InfinityOf(time) ?? $"{DateAndTimeOf(time.ToUniversalTime())}Z";

    private static string DateAndTimeOf(DateTime time) => time.ToString("yyyy-MM-dd HH:mm:ss.ffffff", CultureInfo.InvariantCulture);

    private static string? InfinityOf(DateTime time) =>
        time == DateTime.MinValue ? "-infinity"
        : time == DateTime.MaxValue ? "infinity"
        : null;

    private static string Timestamp(Instant time) =>
        time == Instant.MinValue ? "-infinity"
        : time == Instant.MaxValue ? "infinity"
        : $"{DateAndTime.Format(time.InUtc().LocalDateTime)}Z{Era(time.InUtc().Year)}";

    private static string Timestamp(LocalDateTime time) =>
        time == LocalDateTime.MinIsoValue ? "-infinity"
        : time == LocalDateTime.MaxIsoValue ? "infinity"
        : DateAndTime.Format(time) + Era(time.Year);

    private static string DateOf(DateOnly date) =>
        date == DateOnly.MinValue ? "-infinity"
        : date == DateOnly.MaxValue ? "infinity"
        : date.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture);

    private static string DateOf(LocalDate date) =>
        date == LocalDate.MinIsoValue ? "-infinity"
        : date == LocalDate.MaxIsoValue ? "infinity"
        : Date.Format(date) + Era(date.Year);

    private static string Era(int year) => year > 0 ? "" : " BC";

    private static string Units(Period period)
    {
        (long Count, string Unit)[] units =
        [
            (period.Years, "years"),
            (period.Months, "months"),
            (period.Weeks, "weeks"),
            (period.Days, "days"),
            (period.Hours, "hours"),
            (period.Minutes, "minutes"),
            (period.Seconds, "seconds"),
            (period.Milliseconds, "milliseconds"),
            (period.Ticks / 10 + period.Nanoseconds / 1000, "microseconds"),
        ];
        var used = units.Where(unit => unit.Count != 0).Select(unit => $"{Invariant(unit.Count)} {unit.Unit}").ToArray();

        return used.Length == 0 ? "0 days" : string.Join(" ", used);
    }

    private static string Hours(TimeSpan time) => string.Create(CultureInfo.InvariantCulture,
        $"{(time < TimeSpan.Zero ? "-" : "")}{Math.Abs(time.Ticks / TimeSpan.TicksPerHour)}:{time:mm\\:ss\\.ffffff}");
}
