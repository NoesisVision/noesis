using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Persistence.PostgreSql;

/// <summary>A query that can still have a <c>limit</c>.</summary>
[ValueObject]
public class AfterOrderBy<TRow> : AfterLimit<TRow>
{
    internal AfterOrderBy(string text) : base(text) { }

    public AfterLimit<TRow> Limit(int rows) => new($"{Text}\nlimit {Literals.Of(rows).Text}");

    public AfterLimit<TRow> Limit(SqlExpression<int> rows) => new($"{Text}\nlimit {rows.Text}");

    public AfterLimit<TRow> Limit(SqlExpression<long> rows) => new($"{Text}\nlimit {rows.Text}");
}
