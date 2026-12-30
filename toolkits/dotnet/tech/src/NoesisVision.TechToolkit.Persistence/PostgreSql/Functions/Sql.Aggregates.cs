using System.Numerics;

namespace NoesisVision.TechToolkit.Persistence.PostgreSql;

public static partial class Sql
{
    /// <summary><c>count(*)</c></summary>
    public static Aggregate<long> Count() => new("count", "*");

    public static Aggregate<long> Count(SqlExpression value) => Aggregate<long>("count", value);

    public static Aggregate<long> Count(DistinctKeyword distinct, SqlExpression value) => AggregateDistinct<long>("count", value);

    public static Aggregate<long> Sum(SqlExpression<short> value) => Aggregate<long>("sum", value);

    public static Aggregate<long> Sum(SqlExpression<int> value) => Aggregate<long>("sum", value);

    public static Aggregate<decimal> Sum(SqlExpression<long> value) => Aggregate<decimal>("sum", value);

    public static Aggregate<T> Sum<T>(SqlExpression<T> value) where T : IFloatingPoint<T> => Aggregate<T>("sum", value);

    public static Aggregate<TimeSpan> Sum(SqlExpression<TimeSpan> value) => Aggregate<TimeSpan>("sum", value);

    public static Aggregate<decimal> Avg<T>(SqlExpression<T> value) where T : IBinaryInteger<T> => Aggregate<decimal>("avg", value);

    public static Aggregate<decimal> Avg(SqlExpression<decimal> value) => Aggregate<decimal>("avg", value);

    public static Aggregate<double> Avg(SqlExpression<double> value) => Aggregate<double>("avg", value);

    public static Aggregate<double> Avg(SqlExpression<float> value) => Aggregate<double>("avg", value);

    public static Aggregate<TimeSpan> Avg(SqlExpression<TimeSpan> value) => Aggregate<TimeSpan>("avg", value);

    public static Aggregate<T> Min<T>(SqlExpression<T> value) => Aggregate<T>("min", value);

    public static Aggregate<T> Max<T>(SqlExpression<T> value) => Aggregate<T>("max", value);

    public static Aggregate<bool> BoolAnd(SqlExpression<bool> condition) => Aggregate<bool>("bool_and", condition);

    public static Aggregate<bool> BoolOr(SqlExpression<bool> condition) => Aggregate<bool>("bool_or", condition);

    public static Aggregate<string> StringAgg(SqlExpression<string> value, SqlExpression<string> separator) =>
        Aggregate<string>("string_agg", value, separator);

    public static Aggregate<string> StringAgg(DistinctKeyword distinct, SqlExpression<string> value, SqlExpression<string> separator) =>
        AggregateDistinct<string>("string_agg", value, separator);

    public static Aggregate<T[]> ArrayAgg<T>(SqlExpression<T> value) => Aggregate<T[]>("array_agg", value.WithKnownType);

    public static Aggregate<T[]> ArrayAgg<T>(DistinctKeyword distinct, SqlExpression<T> value) =>
        AggregateDistinct<T[]>("array_agg", value.WithKnownType);

    public static Aggregate<Jsonb> JsonbAgg(SqlExpression value) => Aggregate<Jsonb>("jsonb_agg", value.WithKnownType);

    public static Aggregate<Jsonb> JsonbObjectAgg(SqlExpression<string> key, SqlExpression value) =>
        Aggregate<Jsonb>("jsonb_object_agg", key, value);

    /// <summary>The standard deviation of a sample.</summary>
    public static Aggregate<decimal> Stddev(SqlExpression<decimal> value) => Aggregate<decimal>("stddev", value);

    /// <summary>The variance of a sample.</summary>
    public static Aggregate<decimal> Variance(SqlExpression<decimal> value) => Aggregate<decimal>("variance", value);

    /// <summary>The value at this fraction of the sorted rows, between two of them when needed: 0.5 is the median.</summary>
    public static OrderedSetAggregate<double> PercentileCont(SqlExpression<double> fraction) =>
        new(Call<double>("percentile_cont", fraction).Text);

    /// <summary>The first value at or after this fraction of the sorted rows.</summary>
    public static OrderedSetAggregate<T> PercentileDisc<T>(SqlExpression<double> fraction) =>
        new(Call<T>("percentile_disc", fraction).Text);

    /// <summary>The value that comes most often.</summary>
    public static OrderedSetAggregate<T> Mode<T>() => new("mode()");
}
