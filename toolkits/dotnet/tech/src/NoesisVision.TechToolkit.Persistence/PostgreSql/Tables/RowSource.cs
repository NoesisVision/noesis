using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Persistence.PostgreSql;

/// <summary>A function or a list of values that gives rows. To read it in <c>from</c>, name its columns with <c>As</c>.</summary>
[ValueObject]
public sealed class RowSource<TRow>
{
    private readonly string _text;

    private readonly bool _needsTypes;

    internal RowSource(string text, bool needsTypes = false) => (_text, _needsTypes) = (text, needsTypes);

    internal DerivedTable<TColumns> Named<TColumns>(string alias, TColumns columns, params Column[] source)
    {
        var name = Identifiers.Exact(alias);
        return new($"{_text} as {name} ({Shapes.NamesOf(columns, source, _needsTypes)})", name);
    }

    internal RowSource<TNumbered> Numbered<TNumbered>() => new($"{_text} with ordinality");
}
