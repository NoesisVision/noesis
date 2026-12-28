using NodaTime;

namespace NoesisVision.TechToolkit.Persistence.PostgreSql;

public static partial class Sql
{
    public static SqlExpression<Instant> DateTrunc(DatePart part, SqlExpression<Instant> time) =>
        Call<Instant>("date_trunc", NameOf(part), time);

    public static SqlExpression<LocalDateTime> DateTrunc(DatePart part, SqlExpression<LocalDateTime> time) =>
        Call<LocalDateTime>("date_trunc", NameOf(part), time);

    /// <summary>The start of the interval of this length that holds the time, counted from <paramref name="origin"/>.</summary>
    public static SqlExpression<Instant> DateBin(
        SqlExpression<Duration> length, SqlExpression<Instant> time, SqlExpression<Instant> origin) =>
        Call<Instant>("date_bin", length, time, origin);

    /// <summary>The start of the interval of this length that holds the time, counted from <paramref name="origin"/>.</summary>
    public static SqlExpression<Instant> DateBin(
        SqlExpression<TimeSpan> length, SqlExpression<Instant> time, SqlExpression<Instant> origin) =>
        Call<Instant>("date_bin", length, time, origin);

    /// <summary>The start of the interval of this length that holds the time, counted from <paramref name="origin"/>.</summary>
    public static SqlExpression<LocalDateTime> DateBin(
        SqlExpression<Duration> length, SqlExpression<LocalDateTime> time, SqlExpression<LocalDateTime> origin) =>
        Call<LocalDateTime>("date_bin", length, time, origin);

    /// <summary>The start of the interval of this length that holds the time, counted from <paramref name="origin"/>.</summary>
    public static SqlExpression<LocalDateTime> DateBin(
        SqlExpression<TimeSpan> length, SqlExpression<LocalDateTime> time, SqlExpression<LocalDateTime> origin) =>
        Call<LocalDateTime>("date_bin", length, time, origin);

    /// <summary>Years, months and days from the earlier time to the later one.</summary>
    public static SqlExpression<Period> Age(SqlExpression<Instant> later, SqlExpression<Instant> earlier) =>
        Call<Period>("age", later, earlier);

    /// <summary>Years, months and days from the earlier time to the later one.</summary>
    public static SqlExpression<Period> Age(SqlExpression<LocalDateTime> later, SqlExpression<LocalDateTime> earlier) =>
        Call<Period>("age", later, earlier);

    public static SqlExpression<decimal> Extract(DatePart part, SqlExpression<Instant> time) => ExtractFrom(part, time);

    public static SqlExpression<decimal> Extract(DatePart part, SqlExpression<LocalDateTime> time) => ExtractFrom(part, time);

    public static SqlExpression<decimal> Extract(DatePart part, SqlExpression<LocalDate> date) => ExtractFrom(part, date);

    public static SqlExpression<decimal> Extract(DatePart part, SqlExpression<LocalTime> time) => ExtractFrom(part, time);

    public static SqlExpression<decimal> Extract(DatePart part, SqlExpression<Period> interval) => ExtractFrom(part, interval);

    public static SqlExpression<decimal> Extract(DatePart part, SqlExpression<Duration> interval) => ExtractFrom(part, interval);

    public static SqlExpression<string> ToChar(SqlExpression<Instant> time, SqlExpression<string> format) =>
        Call<string>("to_char", time, format);

    public static SqlExpression<string> ToChar(SqlExpression<LocalDateTime> time, SqlExpression<string> format) =>
        Call<string>("to_char", time, format);

    public static SqlExpression<string> ToChar(SqlExpression<LocalDate> date, SqlExpression<string> format) =>
        Call<string>("to_char", date, format);

    public static SqlExpression<string> ToChar(SqlExpression<Period> interval, SqlExpression<string> format) =>
        Call<string>("to_char", interval, format);

    public static SqlExpression<string> ToChar(SqlExpression<Duration> interval, SqlExpression<string> format) =>
        Call<string>("to_char", interval, format);

    public static RowSource<Instant> GenerateSeries(
        SqlExpression<Instant> first, SqlExpression<Instant> last, SqlExpression<Period> step) =>
        Rows<Instant>("generate_series", first, last, step);

    public static RowSource<Instant> GenerateSeries(
        SqlExpression<Instant> first, SqlExpression<Instant> last, SqlExpression<Duration> step) =>
        Rows<Instant>("generate_series", first, last, step);

    public static RowSource<Instant> GenerateSeries(
        SqlExpression<Instant> first, SqlExpression<Instant> last, SqlExpression<TimeSpan> step) =>
        Rows<Instant>("generate_series", first, last, step);

    public static RowSource<LocalDateTime> GenerateSeries(
        SqlExpression<LocalDateTime> first, SqlExpression<LocalDateTime> last, SqlExpression<Period> step) =>
        Rows<LocalDateTime>("generate_series", first, last, step);

    public static RowSource<LocalDateTime> GenerateSeries(
        SqlExpression<LocalDateTime> first, SqlExpression<LocalDateTime> last, SqlExpression<Duration> step) =>
        Rows<LocalDateTime>("generate_series", first, last, step);

    public static RowSource<LocalDateTime> GenerateSeries(
        SqlExpression<LocalDateTime> first, SqlExpression<LocalDateTime> last, SqlExpression<TimeSpan> step) =>
        Rows<LocalDateTime>("generate_series", first, last, step);

    public static Aggregate<Period> Sum(SqlExpression<Period> value) => Aggregate<Period>("sum", value);

    public static Aggregate<Duration> Sum(SqlExpression<Duration> value) => Aggregate<Duration>("sum", value);

    public static Aggregate<Period> Avg(SqlExpression<Period> value) => Aggregate<Period>("avg", value);

    public static Aggregate<Duration> Avg(SqlExpression<Duration> value) => Aggregate<Duration>("avg", value);

    public static FrameBound Preceding(SqlExpression<Period> time) => new($"{time.Text} preceding");

    public static FrameBound Preceding(SqlExpression<Duration> time) => new($"{time.Text} preceding");

    public static FrameBound Following(SqlExpression<Period> time) => new($"{time.Text} following");

    public static FrameBound Following(SqlExpression<Duration> time) => new($"{time.Text} following");
}
