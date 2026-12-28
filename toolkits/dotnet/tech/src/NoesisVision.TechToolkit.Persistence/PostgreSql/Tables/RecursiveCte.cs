using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Persistence.PostgreSql;

/// <summary>A query of <c>with recursive</c> that reads its own rows.</summary>
[ValueObject]
public sealed class RecursiveCte<TColumns> : TableReference, RecursiveCommonTable
{
    private readonly string _name;

    private readonly string _query;

    internal RecursiveCte(string name, string query)
    {
        _name = name;
        _query = query;
        Columns = Shapes.ColumnsOf<TColumns>(name);
    }

    public TColumns Columns { get; }

    /// <summary><c>t.*</c></summary>
    public AllColumns All => new(_name);

    string SqlNode.Text => _name;

    string RecursiveCommonTable.Declaration => $"{_name} as (\n{_query}\n)";
}
