using NodaTime;
using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Persistence.PostgreSql;

/// <summary>
/// The same SQL with a type of NodaTime: <c>Now().ToInstant()</c> is still <c>now()</c>. For the functions that take no time
/// and so cannot tell which types the application uses.
/// </summary>
[TechnicalService]
public static class NodaTimeConversions
{
    extension(SqlExpression<DateTime> time)
    {
        /// <summary>For a <c>timestamptz</c>: <c>Now().ToInstant()</c>.</summary>
        public SqlExpression<Instant> ToInstant() => new(time.Text, time.Precedence);

        /// <summary>For a <c>timestamp</c>: <c>LocalTimestamp.ToLocalDateTime()</c>.</summary>
        public SqlExpression<LocalDateTime> ToLocalDateTime() => new(time.Text, time.Precedence);
    }

    extension(SqlExpression<DateOnly> date)
    {
        /// <summary><c>CurrentDate.ToLocalDate()</c></summary>
        public SqlExpression<LocalDate> ToLocalDate() => new(date.Text, date.Precedence);
    }

    extension(SqlExpression<TimeSpan> interval)
    {
        /// <summary><c>Interval("1 month").ToPeriod()</c></summary>
        public SqlExpression<Period> ToPeriod() => new(interval.Text, interval.Precedence);

        /// <summary>For an <c>interval</c> without months: <c>Interval("90 minutes").ToDuration()</c>.</summary>
        public SqlExpression<Duration> ToDuration() => new(interval.Text, interval.Precedence);
    }
}
