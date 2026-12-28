using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Persistence.PostgreSql;

/// <summary>A query with <c>order by</c>.</summary>
[ValueObject]
public sealed class AfterSortedRows<TRow> : AfterOrderBy<TRow>
{
    internal AfterSortedRows(string text) : base(text) { }

    /// <summary><c>fetch first … rows with ties</c>: also the rows that sort equal to the last one.</summary>
    public AfterOffset<TRow> FetchFirstWithTies(int rows) => new($"{Text}\nfetch first {Literals.Of(rows).Text} rows with ties");
}
