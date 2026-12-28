using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Persistence.PostgreSql;

/// <summary><c>on conflict (…)</c>, which can name a partial index.</summary>
[ValueObject]
public sealed class Conflict : ConflictAction
{
    internal Conflict(string text) : base(text) { }

    /// <summary>The condition of a partial unique index.</summary>
    public ConflictAction Where(SqlExpression<bool> condition) => new($"{Text} where {condition.Text}");
}
