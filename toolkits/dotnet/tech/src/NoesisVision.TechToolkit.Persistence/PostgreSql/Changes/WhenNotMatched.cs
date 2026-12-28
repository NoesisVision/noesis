using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Persistence.PostgreSql;

/// <summary>A <c>when not matched</c>, which needs its action.</summary>
[ValueObject]
public sealed partial class WhenNotMatched
{
    private readonly string _text;

    internal WhenNotMatched(string text) => _text = text;

    public AfterMergeAction ThenDoNothing() => new($"{_text} then do nothing");
}
