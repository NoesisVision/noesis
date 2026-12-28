using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Persistence.PostgreSql;

/// <summary>An <c>insert</c> that can take one more row.</summary>
[ValueObject]
public sealed class AfterValues<TRow> : AfterInsert, TakesValues<TRow, AfterValues<TRow>>
{
    internal AfterValues(string text) : base(text) { }

    AfterValues<TRow> TakesValues<TRow, AfterValues<TRow>>.Add(string row) => new($"{Text},\n    {row}");
}
