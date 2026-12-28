using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Persistence.PostgreSql;

/// <summary>An <c>update</c> that can set more columns and read other tables.</summary>
[ValueObject]
public sealed class AfterSet : ChangeOfTables, TakesAssignments<AfterSet>
{
    internal AfterSet(string text) : base(text) { }

    public ChangeWithTables From(TableReference table, params TableReference[] tables) =>
        new($"{Text}\nfrom {Lists.Of(table, tables)}");

    AfterSet TakesAssignments<AfterSet>.Assign(string assignment) => new($"{Text}, {assignment}");
}
