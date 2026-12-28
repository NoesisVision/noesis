using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Persistence.PostgreSql;

/// <summary><c>then insert (…)</c> that needs its values.</summary>
[ValueObject]
public sealed class MergeInsert<TRow> : TakesValues<TRow, AfterMergeAction>
{
    private readonly string _text;

    internal MergeInsert(string text) => _text = text;

    AfterMergeAction TakesValues<TRow, AfterMergeAction>.Add(string row) => new($"{_text} values {row}");
}
