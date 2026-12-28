using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Persistence.PostgreSql;

/// <summary>A <c>merge</c> that needs its source.</summary>
[ValueObject]
public sealed class MergeTarget
{
    private readonly string _text;

    internal MergeTarget(string text) => _text = text;

    public MergeCondition Using(TableReference source) => new($"{_text}\nusing {source.Text}");
}
