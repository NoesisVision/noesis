using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Persistence.PostgreSql;

/// <summary>A <c>when</c> about a stored row, which needs its action.</summary>
[ValueObject]
public sealed class WhenMatched
{
    private readonly string _text;

    internal WhenMatched(string text) => _text = text;

    public MergeUpdate ThenUpdate() => new($"{_text} then update");

    public AfterMergeAction ThenDelete() => new($"{_text} then delete");

    public AfterMergeAction ThenDoNothing() => new($"{_text} then do nothing");
}
