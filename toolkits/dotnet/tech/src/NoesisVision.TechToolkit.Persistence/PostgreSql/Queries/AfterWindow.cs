using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Persistence.PostgreSql;

/// <summary>A query that can still have an <c>order by</c>.</summary>
[ValueObject]
public class AfterWindow<TRow> : AfterOrderBy<TRow>
{
    internal AfterWindow(string text) : base(text) { }

    public AfterSortedRows<TRow> OrderBy(Ordering key, params Ordering[] keys) => new($"{Text}\norder by {Lists.Of(key, keys)}");
}
