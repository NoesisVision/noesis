using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Persistence.PostgreSql;

/// <summary>A <c>delete</c> that can read other tables.</summary>
[ValueObject]
public sealed class AfterDelete : ChangeOfTables
{
    internal AfterDelete(string text) : base(text) { }

    public ChangeWithTables Using(TableReference table, params TableReference[] tables) =>
        new($"{Text}\nusing {Lists.Of(table, tables)}");
}
