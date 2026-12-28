using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Persistence.PostgreSql;

/// <summary>A query that can still have a <c>where</c>.</summary>
[ValueObject]
public class AfterTables<TRow> : AfterWhere<TRow>
{
    internal AfterTables(string text) : base(text) { }

    public AfterWhere<TRow> Where(SqlExpression<bool> condition) => new($"{Text}\nwhere {condition.Text}");
}
