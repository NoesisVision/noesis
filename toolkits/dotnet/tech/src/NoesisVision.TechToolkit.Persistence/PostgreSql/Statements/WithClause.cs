using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Persistence.PostgreSql;

/// <summary>A <c>with</c>, which needs its statement.</summary>
[ValueObject]
public sealed class WithClause : StatementStart
{
    internal WithClause(string keyword, IEnumerable<RecursiveCommonTable> tables)
        : base($"{keyword} {string.Join(",\n", tables.Select(table => table.Declaration))}\n") { }

    internal WithClause() : base("") { }
}
