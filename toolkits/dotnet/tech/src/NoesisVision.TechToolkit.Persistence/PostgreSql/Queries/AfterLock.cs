using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Persistence.PostgreSql;

/// <summary>A query after <c>for update</c> or another lock.</summary>
[ValueObject]
public sealed class AfterLock<TRow> : Query<TRow>
{
    internal AfterLock(string text) : base(text) { }

    /// <summary>Locks the rows of this table only. Takes the table with its alias, as it is in <c>from</c>.</summary>
    public AfterLock<TRow> Of<TTable>(Table<TTable> table) where TTable : Table<TTable> => new($"{Text} of {table.NameInQuery}");

    /// <summary>Leaves out the rows that another transaction has locked.</summary>
    public Query<TRow> SkipLocked() => new($"{Text} skip locked");

    /// <summary>Fails at once when another transaction has locked a row.</summary>
    public Query<TRow> NoWait() => new($"{Text} nowait");
}
