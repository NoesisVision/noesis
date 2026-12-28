using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Persistence.PostgreSql;

/// <summary>A query of <c>with</c> that names its columns. Read it as a table: <c>From(recent)</c>, <c>recent.Columns.Id</c>.</summary>
[ValueObject]
public sealed class Cte<TColumns> : TableReference, CommonTable
{
    private readonly string _name;

    private readonly string _query;

    private readonly string _materialized;

    private readonly string? _alias;

    internal Cte(string name, string query, string materialized = "", string? alias = null)
    {
        _name = name;
        _query = query;
        _materialized = materialized;
        _alias = alias;
        Columns = Shapes.ColumnsOf<TColumns>(alias ?? name);
    }

    public TColumns Columns { get; }

    /// <summary><c>t.*</c></summary>
    public AllColumns All => new(_alias ?? _name);

    string SqlNode.Text => _alias is null ? _name : $"{_name} as {_alias}";

    string RecursiveCommonTable.Declaration => $"{_name} as {_materialized}(\n{_query}\n)";

    /// <summary>The same query under another name in <c>from</c>, to join it twice.</summary>
    public Cte<TColumns> As(string alias) => new(_name, _query, _materialized, Identifiers.Exact(alias));

    /// <summary>Runs the query once, on its own.</summary>
    public Cte<TColumns> Materialized() => new(_name, _query, "materialized ", _alias);

    /// <summary>Lets PostgreSQL merge the query into the one that reads it.</summary>
    public Cte<TColumns> NotMaterialized() => new(_name, _query, "not materialized ", _alias);

    /// <summary>
    /// Makes the query recursive: <paramref name="next"/> reads the rows found so far. Pass the result to
    /// <c>WithRecursive</c>.
    /// </summary>
    public RecursiveCte<TColumns> UnionAll<TNext>(Func<Cte<TColumns>, Query<Named<TNext>>> next) => Recursive("union all", next);

    /// <summary>As <c>UnionAll</c>, but drops the rows found before, which ends a cycle.</summary>
    public RecursiveCte<TColumns> Union<TNext>(Func<Cte<TColumns>, Query<Named<TNext>>> next) => Recursive("union", next);

    private RecursiveCte<TColumns> Recursive<TNext>(string union, Func<Cte<TColumns>, Query<Named<TNext>>> next)
    {
        Shapes.RequireSameColumns<TColumns, TNext>();
        return new(_name, $"({_query})\n{union}\n{next(this).InParentheses}");
    }
}
