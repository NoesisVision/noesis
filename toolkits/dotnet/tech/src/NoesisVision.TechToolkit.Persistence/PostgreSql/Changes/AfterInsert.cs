using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Persistence.PostgreSql;

/// <summary>An <c>insert</c> that can still have an <c>on conflict</c>.</summary>
[ValueObject]
public class AfterInsert : DataChange
{
    internal AfterInsert(string text) : base(text) { }

    /// <summary>A conflict with any unique index.</summary>
    public AnyConflict OnConflict() => new($"{Text}\non conflict");

    /// <summary>A conflict with the unique index of these columns or expressions.</summary>
    public Conflict OnConflict(SqlExpression column, params SqlExpression[] columns) =>
        new($"{Text}\non conflict ({string.Join(", ", columns.Prepend(column).Select(IndexKeyOf))})");

    public ConflictAction OnConflictOnConstraint(string name) =>
        new($"{Text}\non conflict on constraint {Identifiers.Exact(name)}");

    private static string IndexKeyOf(SqlExpression key) => key is Column column ? column.Name : $"({key.Text})";
}
