using System.Numerics;

namespace NoesisVision.TechToolkit.Persistence.PostgreSql;

public static partial class Sql
{
    /// <summary>When the transaction started.</summary>
    public static SqlExpression<DateTime> Now() => Call<DateTime>("now");

    /// <summary>The time at this moment, which moves on during a statement.</summary>
    public static SqlExpression<DateTime> ClockTimestamp() => Call<DateTime>("clock_timestamp");

    public static SqlExpression<DateTime> CurrentTimestamp { get; } = new("current_timestamp");

    public static SqlExpression<DateTime> LocalTimestamp { get; } = new("localtimestamp");

    public static SqlExpression<DateOnly> CurrentDate { get; } = new("current_date");

    /// <summary><c>interval '1 month'</c>. A <c>TimeSpan</c> is an interval too, but knows no months.</summary>
    [ConstantsOnly]
    public static SqlExpression<TimeSpan> Interval(string interval) => new($"interval {Literals.Quoted(interval)}");

    public static SqlExpression<DateTime> DateTrunc(DatePart part, SqlExpression<DateTime> time) =>
        Call<DateTime>("date_trunc", NameOf(part), time);

    public static SqlExpression<DateTimeOffset> DateTrunc(DatePart part, SqlExpression<DateTimeOffset> time) =>
        Call<DateTimeOffset>("date_trunc", NameOf(part), time);

    /// <summary>The start of the interval of this length that holds the time, counted from <paramref name="origin"/>.</summary>
    public static SqlExpression<DateTime> DateBin(
        SqlExpression<TimeSpan> length, SqlExpression<DateTime> time, SqlExpression<DateTime> origin) =>
        Call<DateTime>("date_bin", length, time, origin);

    public static SqlExpression<decimal> Extract(DatePart part, SqlExpression<DateTime> time) => ExtractFrom(part, time);

    public static SqlExpression<decimal> Extract(DatePart part, SqlExpression<DateTimeOffset> time) => ExtractFrom(part, time);

    public static SqlExpression<decimal> Extract(DatePart part, SqlExpression<DateOnly> date) => ExtractFrom(part, date);

    public static SqlExpression<decimal> Extract(DatePart part, SqlExpression<TimeOnly> time) => ExtractFrom(part, time);

    public static SqlExpression<decimal> Extract(DatePart part, SqlExpression<TimeSpan> interval) => ExtractFrom(part, interval);

    /// <summary>Years, months and days from the earlier time to the later one.</summary>
    public static SqlExpression<TimeSpan> Age(SqlExpression<DateTime> later, SqlExpression<DateTime> earlier) =>
        Call<TimeSpan>("age", later, earlier);

    public static SqlExpression<string> ToChar(SqlExpression<DateTime> time, SqlExpression<string> format) =>
        Call<string>("to_char", time, format);

    public static SqlExpression<string> ToChar(SqlExpression<DateTimeOffset> time, SqlExpression<string> format) =>
        Call<string>("to_char", time, format);

    public static SqlExpression<string> ToChar(SqlExpression<TimeSpan> interval, SqlExpression<string> format) =>
        Call<string>("to_char", interval, format);

    public static SqlExpression<string> ToChar<T>(SqlExpression<T> number, SqlExpression<string> format) where T : INumber<T> =>
        Call<string>("to_char", number, format);

    public static SqlExpression<DateOnly> ToDate(SqlExpression<string> text, SqlExpression<string> format) =>
        Call<DateOnly>("to_date", text, format);

    public static SqlExpression<DateTime> ToTimestamp(SqlExpression<string> text, SqlExpression<string> format) =>
        Call<DateTime>("to_timestamp", text, format);

    /// <summary>The time this many seconds after 1970-01-01 in UTC.</summary>
    public static SqlExpression<DateTime> ToTimestamp(SqlExpression<double> seconds) => Call<DateTime>("to_timestamp", seconds);

    public static SqlExpression<DateOnly> MakeDate(SqlExpression<int> year, SqlExpression<int> month, SqlExpression<int> day) =>
        Call<DateOnly>("make_date", year, month, day);

    private static SqlExpression<decimal> ExtractFrom(DatePart part, SqlExpression time) => new($"extract({NameOf(part).Text} from {time.Text})");

    private static SqlExpression<string> NameOf(DatePart part) => Literals.Of(part.ToString().ToLowerInvariant());
}
