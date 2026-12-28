using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Persistence.PostgreSql;

/// <summary>A join that needs its condition.</summary>
[ValueObject]
public sealed class JoinCondition<TNext>
{
    private readonly Joinable<TNext> _tables;

    private readonly string _join;

    internal JoinCondition(Joinable<TNext> tables, string join) => (_tables, _join) = (tables, join);

    public TNext On(SqlExpression<bool> condition) => _tables.Append($"{_join} on {condition.Text}");

    /// <summary><c>using (id)</c>: both tables have these columns, and they are equal.</summary>
    public TNext Using(Column column, params Column[] columns) => _tables.Append($"{_join} using ({Lists.NamesOf(column, columns)})");
}
