using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Persistence.PostgreSql;

/// <summary>Arithmetic of dates, times and intervals.</summary>
[TechnicalService]
public static class TimeOperators
{
    extension(SqlExpression<DateTime> time)
    {
        public static SqlExpression<DateTime> operator +(SqlExpression<DateTime> left, SqlExpression<TimeSpan> right) =>
            Operators.Binary<DateTime>(left, "+", right, Precedence.Additive);

        public static SqlExpression<DateTime> operator -(SqlExpression<DateTime> left, SqlExpression<TimeSpan> right) =>
            Operators.Binary<DateTime>(left, "-", right, Precedence.Additive);

        public static SqlExpression<TimeSpan> operator -(SqlExpression<DateTime> left, SqlExpression<DateTime> right) =>
            Operators.Binary<TimeSpan>(left, "-", right, Precedence.Additive);

        /// <summary>Turns a <c>timestamptz</c> into the <c>timestamp</c> of that zone, and the other way round.</summary>
        public SqlExpression<DateTime> AtTimeZone(SqlExpression<string> zone) => InZone(time, zone);
    }

    extension(SqlExpression<DateTimeOffset> time)
    {
        public static SqlExpression<DateTimeOffset> operator +(SqlExpression<DateTimeOffset> left, SqlExpression<TimeSpan> right) =>
            Operators.Binary<DateTimeOffset>(left, "+", right, Precedence.Additive);

        public static SqlExpression<DateTimeOffset> operator -(SqlExpression<DateTimeOffset> left, SqlExpression<TimeSpan> right) =>
            Operators.Binary<DateTimeOffset>(left, "-", right, Precedence.Additive);

        public static SqlExpression<TimeSpan> operator -(SqlExpression<DateTimeOffset> left, SqlExpression<DateTimeOffset> right) =>
            Operators.Binary<TimeSpan>(left, "-", right, Precedence.Additive);

        /// <summary>The <c>timestamp</c> of that zone.</summary>
        public SqlExpression<DateTime> AtTimeZone(SqlExpression<string> zone) => InZone(time, zone);
    }

    extension(SqlExpression<DateOnly>)
    {
        public static SqlExpression<DateOnly> operator +(SqlExpression<DateOnly> left, SqlExpression<int> days) =>
            Operators.Binary<DateOnly>(left, "+", days, Precedence.Additive);

        public static SqlExpression<DateOnly> operator -(SqlExpression<DateOnly> left, SqlExpression<int> days) =>
            Operators.Binary<DateOnly>(left, "-", days, Precedence.Additive);

        public static SqlExpression<int> operator -(SqlExpression<DateOnly> left, SqlExpression<DateOnly> right) =>
            Operators.Binary<int>(left, "-", right, Precedence.Additive);

        public static SqlExpression<DateTime> operator +(SqlExpression<DateOnly> left, SqlExpression<TimeSpan> right) =>
            Operators.Binary<DateTime>(left, "+", right, Precedence.Additive);

        public static SqlExpression<DateTime> operator -(SqlExpression<DateOnly> left, SqlExpression<TimeSpan> right) =>
            Operators.Binary<DateTime>(left, "-", right, Precedence.Additive);
    }

    extension(SqlExpression<TimeSpan>)
    {
        public static SqlExpression<TimeSpan> operator +(SqlExpression<TimeSpan> left, SqlExpression<TimeSpan> right) =>
            Operators.Binary<TimeSpan>(left, "+", right, Precedence.Additive);

        public static SqlExpression<TimeSpan> operator -(SqlExpression<TimeSpan> left, SqlExpression<TimeSpan> right) =>
            Operators.Binary<TimeSpan>(left, "-", right, Precedence.Additive);

        public static SqlExpression<TimeSpan> operator *(SqlExpression<TimeSpan> left, SqlExpression<int> right) =>
            Operators.Binary<TimeSpan>(left, "*", right, Precedence.Multiplicative);

        public static SqlExpression<TimeSpan> operator *(SqlExpression<int> left, SqlExpression<TimeSpan> right) =>
            Operators.Binary<TimeSpan>(left, "*", right, Precedence.Multiplicative);

        public static SqlExpression<TimeSpan> operator /(SqlExpression<TimeSpan> left, SqlExpression<int> right) =>
            Operators.Binary<TimeSpan>(left, "/", right, Precedence.Multiplicative);
    }

    private static SqlExpression<DateTime> InZone(SqlExpression time, SqlExpression<string> zone) =>
        Operators.Binary<DateTime>(time, "at time zone", zone, Precedence.AtTimeZone);
}
