using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Persistence.PostgreSql;

/// <summary>An <c>insert</c> that needs its rows.</summary>
[ValueObject]
public sealed class InsertTarget<TRow> : TakesValues<TRow, AfterValues<TRow>>
{
    private readonly string _text;

    internal InsertTarget(string text) => _text = text;

    /// <summary><c>insert into … select …</c></summary>
    public AfterInsert Select(Query<TRow> query) => new($"{_text}\n{query.Text}");

    AfterValues<TRow> TakesValues<TRow, AfterValues<TRow>>.Add(string row) => new($"{_text}\nvalues {row}");
}
