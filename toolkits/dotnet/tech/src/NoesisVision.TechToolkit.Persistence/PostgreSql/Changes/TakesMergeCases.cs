using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Persistence.PostgreSql;

/// <summary>A <c>merge</c> that can have one more <c>when</c>.</summary>
[TechnicalService]
public interface TakesMergeCases
{
    internal string Text { get; }
}
