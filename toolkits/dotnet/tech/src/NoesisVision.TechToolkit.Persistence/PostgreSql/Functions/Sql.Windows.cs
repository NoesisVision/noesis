namespace NoesisVision.TechToolkit.Persistence.PostgreSql;

public static partial class Sql
{
    public static WindowPartition PartitionBy(SqlExpression key, params SqlExpression[] keys) => new($"partition by {Lists.Of(key, keys)}");

    /// <summary>A window of all rows, sorted.</summary>
    public static WindowOrder OrderBy(Ordering key, params Ordering[] keys) => new($"order by {Lists.Of(key, keys)}");

    /// <summary>A window that several functions share: <c>.Over(w)</c>, and <c>.Window(w)</c> after <c>From</c>.</summary>
    public static NamedWindow Window(string name, WindowSpecification specification) => new(Identifiers.Exact(name), specification);

    public static FrameBound UnboundedPreceding { get; } = new("unbounded preceding");

    public static FrameBound Preceding(SqlExpression<int> rows) => new($"{rows.Text} preceding");

    public static FrameBound Preceding(SqlExpression<TimeSpan> time) => new($"{time.Text} preceding");

    public static FrameBound CurrentRow { get; } = new("current row");

    public static FrameBound Following(SqlExpression<int> rows) => new($"{rows.Text} following");

    public static FrameBound Following(SqlExpression<TimeSpan> time) => new($"{time.Text} following");

    public static FrameBound UnboundedFollowing { get; } = new("unbounded following");

    public static WindowFunction<long> RowNumber() => new("row_number()");

    public static WindowFunction<long> Rank() => new("rank()");

    public static WindowFunction<long> DenseRank() => new("dense_rank()");

    public static WindowFunction<double> PercentRank() => new("percent_rank()");

    public static WindowFunction<double> CumeDist() => new("cume_dist()");

    public static WindowFunction<int> Ntile(SqlExpression<int> buckets) => OverWindow<int>("ntile", buckets);

    public static WindowFunction<T> Lag<T>(SqlExpression<T> value) => OverWindow<T>("lag", value.WithKnownType);

    public static WindowFunction<T> Lag<T>(SqlExpression<T> value, SqlExpression<int> rows) => OverWindow<T>("lag", value.WithKnownType, rows);

    public static WindowFunction<T> Lag<T>(SqlExpression<T> value, SqlExpression<int> rows, SqlExpression<T> otherwise) =>
        OverWindow<T>("lag", value.WithKnownType, rows, otherwise);

    public static WindowFunction<T> Lead<T>(SqlExpression<T> value) => OverWindow<T>("lead", value.WithKnownType);

    public static WindowFunction<T> Lead<T>(SqlExpression<T> value, SqlExpression<int> rows) => OverWindow<T>("lead", value.WithKnownType, rows);

    public static WindowFunction<T> Lead<T>(SqlExpression<T> value, SqlExpression<int> rows, SqlExpression<T> otherwise) =>
        OverWindow<T>("lead", value.WithKnownType, rows, otherwise);

    public static WindowFunction<T> FirstValue<T>(SqlExpression<T> value) => OverWindow<T>("first_value", value.WithKnownType);

    public static WindowFunction<T> LastValue<T>(SqlExpression<T> value) => OverWindow<T>("last_value", value.WithKnownType);

    public static WindowFunction<T> NthValue<T>(SqlExpression<T> value, SqlExpression<int> row) => OverWindow<T>("nth_value", value.WithKnownType, row);

    private static WindowFunction<T> OverWindow<T>(string function, params SqlExpression[] arguments) =>
        new(Call<T>(function, arguments).Text);
}
