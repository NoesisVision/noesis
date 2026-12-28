using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Persistence.PostgreSql;

/// <summary>A query, a function or a list of values in <c>from</c>, with the names of its columns.</summary>
[ValueObject]
public sealed class DerivedTable<TColumns> : TableReference
{
    private readonly string _text;

    private readonly string _alias;

    internal DerivedTable(string text, string alias)
    {
        _text = text;
        _alias = alias;
        Columns = Shapes.ColumnsOf<TColumns>(alias);
    }

    public TColumns Columns { get; }

    /// <summary><c>t.*</c></summary>
    public AllColumns All => new(_alias);

    string SqlNode.Text => _text;
}
