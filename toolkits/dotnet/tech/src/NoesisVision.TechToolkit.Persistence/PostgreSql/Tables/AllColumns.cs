using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Persistence.PostgreSql;

/// <summary><c>o.*</c></summary>
[ValueObject]
public sealed class AllColumns : Selectable
{
    private readonly string _qualifier;

    internal AllColumns(string qualifier) => _qualifier = qualifier;

    string SqlNode.Text => $"{_qualifier}.*";
}
