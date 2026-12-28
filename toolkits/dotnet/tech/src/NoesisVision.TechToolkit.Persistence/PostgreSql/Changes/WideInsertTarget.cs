using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Persistence.PostgreSql;

/// <summary>
/// An <c>insert</c> into more than 16 columns. The number of the values and their types are checked when the statement is
/// built, not when it is compiled.
/// </summary>
[ValueObject]
public sealed class WideInsertTarget
{
    private readonly string _text;

    private readonly IReadOnlyList<Column> _columns;

    internal WideInsertTarget(string text, IReadOnlyList<Column> columns) => (_text, _columns) = (text, columns);

    public AfterInsert Values(params SqlExpression[] values)
    {
        if (!values.Select(value => value.ValueType).SequenceEqual(_columns.Select(column => column.ValueType)))
            throw new DesignError($"{_columns.Count} columns need as many values of the same types.");

        return new($"{_text}\nvalues ({Lists.Of(values.Select(value => value.Untyped))})");
    }
}
