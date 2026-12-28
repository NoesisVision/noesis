using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Persistence.PostgreSql;

/// <summary>A <c>merge</c> that needs its condition.</summary>
[ValueObject]
public sealed class MergeCondition
{
    private readonly string _text;

    internal MergeCondition(string text) => _text = text;

    public MergeSource On(SqlExpression<bool> condition) => new($"{_text} on {condition.Text}");
}
