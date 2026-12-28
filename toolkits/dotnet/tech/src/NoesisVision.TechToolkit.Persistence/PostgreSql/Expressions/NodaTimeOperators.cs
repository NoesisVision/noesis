using NodaTime;
using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Persistence.PostgreSql;

/// <summary>Arithmetic of dates, times and intervals, in the types of NodaTime.</summary>
[TechnicalService]
public static class NodaTimeOperators
{
    extension(SqlExpression<Instant> time)
    {
        public static SqlExpression<Instant> operator +(SqlExpression<Instant> left, SqlExpression<Period> right) =>
            Operators.Binary<Instant>(left, "+", right, Precedence.Additive);

        public static SqlExpression<Instant> operator -(SqlExpression<Instant> left, SqlExpression<Period> right) =>
            Operators.Binary<Instant>(left, "-", right, Precedence.Additive);

        public static SqlExpression<Instant> operator +(SqlExpression<Instant> left, SqlExpression<Duration> right) =>
            Operators.Binary<Instant>(left, "+", right, Precedence.Additive);

        public static SqlExpression<Instant> operator -(SqlExpression<Instant> left, SqlExpression<Duration> right) =>
            Operators.Binary<Instant>(left, "-", right, Precedence.Additive);

        public static SqlExpression<Instant> operator +(SqlExpression<Instant> left, SqlExpression<TimeSpan> right) =>
            Operators.Binary<Instant>(left, "+", right, Precedence.Additive);

        public static SqlExpression<Instant> operator -(SqlExpression<Instant> left, SqlExpression<TimeSpan> right) =>
            Operators.Binary<Instant>(left, "-", right, Precedence.Additive);

        public static SqlExpression<Duration> operator -(SqlExpression<Instant> left, SqlExpression<Instant> right) =>
            Operators.Binary<Duration>(left, "-", right, Precedence.Additive);

        /// <summary>What the clocks of that zone show at this instant.</summary>
        public SqlExpression<LocalDateTime> AtTimeZone(SqlExpression<string> zone) =>
            Operators.Binary<LocalDateTime>(time, "at time zone", zone, Precedence.AtTimeZone);
    }

    extension(SqlExpression<LocalDateTime> time)
    {
        public static SqlExpression<LocalDateTime> operator +(SqlExpression<LocalDateTime> left, SqlExpression<Period> right) =>
            Operators.Binary<LocalDateTime>(left, "+", right, Precedence.Additive);

        public static SqlExpression<LocalDateTime> operator -(SqlExpression<LocalDateTime> left, SqlExpression<Period> right) =>
            Operators.Binary<LocalDateTime>(left, "-", right, Precedence.Additive);

        public static SqlExpression<LocalDateTime> operator +(SqlExpression<LocalDateTime> left, SqlExpression<Duration> right) =>
            Operators.Binary<LocalDateTime>(left, "+", right, Precedence.Additive);

        public static SqlExpression<LocalDateTime> operator -(SqlExpression<LocalDateTime> left, SqlExpression<Duration> right) =>
            Operators.Binary<LocalDateTime>(left, "-", right, Precedence.Additive);

        public static SqlExpression<LocalDateTime> operator +(SqlExpression<LocalDateTime> left, SqlExpression<TimeSpan> right) =>
            Operators.Binary<LocalDateTime>(left, "+", right, Precedence.Additive);

        public static SqlExpression<LocalDateTime> operator -(SqlExpression<LocalDateTime> left, SqlExpression<TimeSpan> right) =>
            Operators.Binary<LocalDateTime>(left, "-", right, Precedence.Additive);

        public static SqlExpression<Period> operator -(SqlExpression<LocalDateTime> left, SqlExpression<LocalDateTime> right) =>
            Operators.Binary<Period>(left, "-", right, Precedence.Additive);

        /// <summary>The instant at which the clocks of that zone show this time.</summary>
        public SqlExpression<Instant> AtTimeZone(SqlExpression<string> zone) =>
            Operators.Binary<Instant>(time, "at time zone", zone, Precedence.AtTimeZone);
    }

    extension(SqlExpression<LocalDate>)
    {
        public static SqlExpression<LocalDate> operator +(SqlExpression<LocalDate> left, SqlExpression<int> days) =>
            Operators.Binary<LocalDate>(left, "+", days, Precedence.Additive);

        public static SqlExpression<LocalDate> operator -(SqlExpression<LocalDate> left, SqlExpression<int> days) =>
            Operators.Binary<LocalDate>(left, "-", days, Precedence.Additive);

        public static SqlExpression<int> operator -(SqlExpression<LocalDate> left, SqlExpression<LocalDate> right) =>
            Operators.Binary<int>(left, "-", right, Precedence.Additive);

        public static SqlExpression<LocalDateTime> operator +(SqlExpression<LocalDate> left, SqlExpression<Period> right) =>
            Operators.Binary<LocalDateTime>(left, "+", right, Precedence.Additive);

        public static SqlExpression<LocalDateTime> operator -(SqlExpression<LocalDate> left, SqlExpression<Period> right) =>
            Operators.Binary<LocalDateTime>(left, "-", right, Precedence.Additive);

        public static SqlExpression<LocalDateTime> operator +(SqlExpression<LocalDate> left, SqlExpression<Duration> right) =>
            Operators.Binary<LocalDateTime>(left, "+", right, Precedence.Additive);

        public static SqlExpression<LocalDateTime> operator -(SqlExpression<LocalDate> left, SqlExpression<Duration> right) =>
            Operators.Binary<LocalDateTime>(left, "-", right, Precedence.Additive);

        public static SqlExpression<LocalDateTime> operator +(SqlExpression<LocalDate> left, SqlExpression<TimeSpan> right) =>
            Operators.Binary<LocalDateTime>(left, "+", right, Precedence.Additive);

        public static SqlExpression<LocalDateTime> operator -(SqlExpression<LocalDate> left, SqlExpression<TimeSpan> right) =>
            Operators.Binary<LocalDateTime>(left, "-", right, Precedence.Additive);
    }

    extension(SqlExpression<Period>)
    {
        public static SqlExpression<Period> operator +(SqlExpression<Period> left, SqlExpression<Period> right) =>
            Operators.Binary<Period>(left, "+", right, Precedence.Additive);

        public static SqlExpression<Period> operator -(SqlExpression<Period> left, SqlExpression<Period> right) =>
            Operators.Binary<Period>(left, "-", right, Precedence.Additive);

        public static SqlExpression<Period> operator *(SqlExpression<Period> left, SqlExpression<int> right) =>
            Operators.Binary<Period>(left, "*", right, Precedence.Multiplicative);

        public static SqlExpression<Period> operator *(SqlExpression<int> left, SqlExpression<Period> right) =>
            Operators.Binary<Period>(left, "*", right, Precedence.Multiplicative);

        public static SqlExpression<Period> operator /(SqlExpression<Period> left, SqlExpression<int> right) =>
            Operators.Binary<Period>(left, "/", right, Precedence.Multiplicative);
    }

    extension(SqlExpression<Duration>)
    {
        public static SqlExpression<Duration> operator +(SqlExpression<Duration> left, SqlExpression<Duration> right) =>
            Operators.Binary<Duration>(left, "+", right, Precedence.Additive);

        public static SqlExpression<Duration> operator -(SqlExpression<Duration> left, SqlExpression<Duration> right) =>
            Operators.Binary<Duration>(left, "-", right, Precedence.Additive);

        public static SqlExpression<Duration> operator *(SqlExpression<Duration> left, SqlExpression<int> right) =>
            Operators.Binary<Duration>(left, "*", right, Precedence.Multiplicative);

        public static SqlExpression<Duration> operator *(SqlExpression<int> left, SqlExpression<Duration> right) =>
            Operators.Binary<Duration>(left, "*", right, Precedence.Multiplicative);

        public static SqlExpression<Duration> operator /(SqlExpression<Duration> left, SqlExpression<int> right) =>
            Operators.Binary<Duration>(left, "/", right, Precedence.Multiplicative);
    }
}
