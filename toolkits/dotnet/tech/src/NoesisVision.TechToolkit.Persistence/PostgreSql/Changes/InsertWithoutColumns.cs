using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Persistence.PostgreSql;

/// <summary>An <c>insert</c> that names no columns.</summary>
[ValueObject]
public sealed class InsertWithoutColumns
{
    private readonly string _text;

    internal InsertWithoutColumns(string text) => _text = text;

    public AfterInsert DefaultValues() => new($"{_text}\ndefault values");
}
