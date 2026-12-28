using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Persistence.PostgreSql;

/// <summary>The rows of two queries. Sort them by <see cref="Position"/> or, when the columns have names, by those.</summary>
[ValueObject]
public sealed class AfterSetOperation<TRow> : AfterOrderBy<TRow>
{
    internal AfterSetOperation(string text) : base(text) { }

    public AfterSortedRows<TRow> OrderBy(Position column, params Position[] columns) => Sorted(Lists.Of(column, columns));

    public AfterSortedRows<TRow> OrderBy(SortKey key, params SortKey[] keys) => Sorted(Lists.Of(key, keys));

    internal AfterSortedRows<TRow> Sorted(string keys) => new($"{Text}\norder by {keys}");
}
