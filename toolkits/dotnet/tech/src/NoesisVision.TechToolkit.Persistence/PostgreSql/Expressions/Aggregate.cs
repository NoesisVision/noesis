using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Persistence.PostgreSql;

/// <summary>A call of an aggregate function.</summary>
[ValueObject]
public sealed class Aggregate<T> : SqlExpression<T>
{
    private readonly string _function;

    private readonly string _arguments;

    private readonly string _order;

    private readonly string _filter;

    internal Aggregate(string function, string arguments, string order = "", string filter = "")
        : base($"{function}({arguments}{order}){filter}") =>
        (_function, _arguments, _order, _filter) = (function, arguments, order, filter);

    internal Aggregate(Column<T> column) : base(column.Text) =>
        (_function, _arguments, _order, _filter) = ("", "", "", "");

    /// <summary>The order of the values inside the aggregate: <c>string_agg(name, ', ' order by name)</c>.</summary>
    public Aggregate<T> OrderBy(Ordering key, params Ordering[] keys) =>
        new(Function, _arguments, $" order by {Lists.Of(key, keys)}", _filter);

    /// <summary><c>filter (where …)</c></summary>
    public Aggregate<T> FilterWhere(SqlExpression<bool> condition) =>
        new(Function, _arguments, _order, $" filter (where {condition.Text})");

    public SqlExpression<T> Over() => Over("()");

    public SqlExpression<T> Over(WindowSpecification window) => Over($"({window.Text})");

    public SqlExpression<T> Over(NamedWindow window) => Over(window.Name);

    private SqlExpression<T> Over(string window) => new($"{Function}({_arguments}{_order}){_filter} over {window}");

    private string Function => _function.Length > 0
        ? _function
        : throw new DesignError($"{Text} is a column of another query, not a call of an aggregate function.");
}
