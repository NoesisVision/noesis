using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Persistence.PostgreSql;

/// <summary>A query after its <c>select</c> list.</summary>
[ValueObject]
public sealed class AfterSelect<TRow> : AfterTables<TRow>
{
    internal AfterSelect(string text) : base(text) { }

    public AfterFrom<TRow> From(TableReference table, params TableReference[] tables) =>
        new($"{Text}\nfrom {Lists.Of(table, tables)}");
}
