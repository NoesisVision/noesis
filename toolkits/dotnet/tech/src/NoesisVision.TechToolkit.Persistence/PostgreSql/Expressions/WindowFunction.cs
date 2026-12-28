using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Persistence.PostgreSql;

/// <summary>A function that needs its window: <c>RowNumber().Over(…)</c>.</summary>
[ValueObject]
public readonly struct WindowFunction<T>
{
    private readonly string _call;

    internal WindowFunction(string call) => _call = call;

    public SqlExpression<T> Over() => new($"{_call} over ()");

    public SqlExpression<T> Over(WindowSpecification window) => new($"{_call} over ({window.Text})");

    public SqlExpression<T> Over(NamedWindow window) => new($"{_call} over {window.Name}");
}
