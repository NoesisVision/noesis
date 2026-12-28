using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Persistence.PostgreSql;

/// <summary>A query that can still have an <c>offset</c>.</summary>
[ValueObject]
public class AfterLimit<TRow> : AfterOffset<TRow>
{
    internal AfterLimit(string text) : base(text) { }

    public AfterOffset<TRow> Offset(int rows) => new($"{Text}\noffset {Literals.Of(rows).Text}");

    public AfterOffset<TRow> Offset(SqlExpression<int> rows) => new($"{Text}\noffset {rows.Text}");

    public AfterOffset<TRow> Offset(SqlExpression<long> rows) => new($"{Text}\noffset {rows.Text}");
}
