using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Persistence.PostgreSql;

/// <summary>A row of several values: <c>(o.placed_on, o.id)</c>.</summary>
[ValueObject]
public sealed class SqlRow<TRow> : SqlExpression<TRow>
{
    internal SqlRow(params SqlExpression[] values) : base($"({string.Join(", ", values.Select(value => value.Text))})") { }
}
