using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Persistence.PostgreSql;

/// <summary>A <c>merge</c> that needs its first <c>when</c>.</summary>
[ValueObject]
public sealed class MergeSource : TakesMergeCases
{
    private readonly string _text;

    internal MergeSource(string text) => _text = text;

    string TakesMergeCases.Text => _text;
}
