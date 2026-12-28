using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Persistence.PostgreSql;

/// <summary>A query that can still have a <c>group by</c>.</summary>
[ValueObject]
public class AfterWhere<TRow> : AfterGroupBy<TRow>
{
    internal AfterWhere(string text) : base(text) { }

    public AfterGroupBy<TRow> GroupBy(GroupingElement element, params GroupingElement[] elements) =>
        new($"{Text}\ngroup by {Lists.Of(element, elements)}");
}
