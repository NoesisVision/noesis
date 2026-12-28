using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Persistence.PostgreSql;

/// <summary>A query that can still have a <c>having</c>.</summary>
[ValueObject]
public class AfterGroupBy<TRow> : AfterHaving<TRow>
{
    internal AfterGroupBy(string text) : base(text) { }

    public AfterHaving<TRow> Having(SqlExpression<bool> condition) => new($"{Text}\nhaving {condition.Text}");
}
