using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Persistence.PostgreSql;

/// <summary>
/// The words of SQL. Import them with <c>using static NoesisVision.TechToolkit.Persistence.PostgreSql.Sql</c>, so that a
/// statement reads as SQL does:
/// <code>
/// Select(o.Id, o.PlacedOn).From(o).Where(o.Id == Param&lt;Guid&gt;("Id")).OrderBy(o.PlacedOn.Desc()).Limit(10)
/// </code>
/// </summary>
[TechnicalService]
public static partial class Sql
{
    private static readonly WithClause Start = new();

    /// <summary>The value of a column that the table chooses.</summary>
    public static DefaultKeyword Default { get; } = new();

    public static NullKeyword Null { get; } = new();

    /// <summary><c>Select(Distinct, o.ClientId)</c>, <c>Count(Distinct, o.ClientId)</c></summary>
    public static DistinctKeyword Distinct { get; } = new();

    /// <summary><c>Select(DistinctOn(o.ClientId), o.ClientId, o.Id)</c></summary>
    public static DistinctClause DistinctOn(SqlExpression key, params SqlExpression[] keys) => new($"distinct on ({Lists.Of(key, keys)})");

    /// <summary>
    /// The parameter <c>@name</c>: a value that each execution gives, as a property of the object passed with the
    /// statement.
    /// </summary>
    public static SqlExpression<T> Param<T>(string name) => typeof(T) == typeof(Jsonb)
        ? new($"{Identifiers.Parameter(name)}::jsonb", Precedence.Cast)
        : new(Identifiers.Parameter(name));

    /// <summary>
    /// Parameters by the properties of the object that carries them, so that the compiler checks their names and types:
    /// <c>var order = Params&lt;OrderRow&gt;();</c> and then <c>order.Of(row => row.Id)</c>.
    /// </summary>
    public static Parameters<TParameters> Params<TParameters>() => new();

    /// <summary>
    /// The parameters that <c>WithColumns(prefix, rows)</c> makes. For <c>WithChanges</c>, the prefix starts with
    /// <c>Added</c>, <c>Changed</c> or <c>Removed</c>.
    /// </summary>
    public static ArrayParameters<TRow> ArrayParams<TRow>(string prefix) => new(prefix);

    /// <summary>
    /// A constant, where C# does not see that one is meant: <c>Select(new { Level = Literal(1) })</c>. It takes any value,
    /// which becomes a part of the SQL text and is logged with it.
    /// </summary>
    public static SqlExpression<T> Literal<T>(T value) => Literals.Of(value);

    /// <summary>A query of one value, where C# does not see that a value is meant.</summary>
    public static SqlExpression<T> Scalar<T>(Query<T> query) => query;

    /// <summary>
    /// An expression written by hand, for what the DSL does not have: <c>Raw&lt;int&gt;($"width_bucket({o.Total}, 0, 100, 5)")</c>.
    /// </summary>
    public static SqlExpression<T> Raw<T>(RawSql sql) => new($"({sql.Text})");

    /// <summary>A function written by hand that gives rows: <c>RawRows&lt;(int, string)&gt;($"my_function({o.Id})")</c>.</summary>
    public static RowSource<TRow> RawRows<TRow>(RawSql sql) => new(sql.Text);

    /// <summary>
    /// Builds a statement on the first call and gives the same one from then on, for the lifetime of the application.
    /// <paramref name="build"/> is a lambda that uses no variable from around it; mark it <c>static</c>, and the compiler
    /// checks that.
    /// </summary>
    public static Statement Cached(Func<Statement> build) => StatementCache.Of(build);

    /// <summary>
    /// As <c>Cached</c>, with one statement for each <paramref name="variant"/>, such as a sort order. All of them stay in
    /// memory, so a variant is one of a few values, never what a user has typed.
    /// </summary>
    public static Statement Cached<TVariant>(TVariant variant, Func<TVariant, Statement> build) where TVariant : notnull =>
        StatementCache.Of(variant, build);

    /// <summary>Several statements in one round trip.</summary>
    public static Statement Batch(Statement statement, params Statement[] statements) =>
        new(string.Join(";\n", statements.Prepend(statement).Select(each => each.Text)));

    private static SqlExpression<T> Call<T>(string function, params SqlExpression[] arguments) =>
        new($"{function}({Lists.Of(arguments)})");

    private static Aggregate<T> Aggregate<T>(string function, params SqlExpression[] arguments) => new(function, Lists.Of(arguments));

    private static Aggregate<T> AggregateDistinct<T>(string function, params SqlExpression[] arguments) =>
        new(function, $"distinct {Lists.Of(arguments)}");
}
