using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Persistence.PostgreSql;

/// <summary>A query after <c>for update</c> or another lock.</summary>
[ValueObject]
public sealed class AfterLock<TRow> : Query<TRow>
{
    private readonly bool _namesTables;

    internal AfterLock(string text, bool namesTables = false) : base(text) => _namesTables = namesTables;

    /// <summary>
    /// Locks the rows of this table only. Takes the table with its alias, as it is in <c>from</c>. Call it once for each
    /// table to lock: <c>for update of o, i</c>.
    /// </summary>
    public AfterLock<TRow> Of<TTable>(Table<TTable> table) where TTable : Table<TTable> =>
        new($"{Text}{(_namesTables ? "," : " of")} {table.NameInQuery}", namesTables: true);

    /// <summary>Leaves out the rows that another transaction has locked.</summary>
    public Query<TRow> SkipLocked() => new($"{Text} skip locked");

    /// <summary>Fails at once when another transaction has locked a row.</summary>
    public Query<TRow> NoWait() => new($"{Text} nowait");
}
