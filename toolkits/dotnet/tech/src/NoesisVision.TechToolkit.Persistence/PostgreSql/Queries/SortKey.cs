using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Persistence.PostgreSql;

/// <summary>An <c>order by</c> key with its direction.</summary>
[ValueObject]
public sealed class SortKey : Ordering
{
    private readonly string _text;

    internal SortKey(string text) => _text = text;

    string SqlNode.Text => _text;

    public Ordering NullsFirst() => new SortKey($"{_text} nulls first");

    public Ordering NullsLast() => new SortKey($"{_text} nulls last");
}
