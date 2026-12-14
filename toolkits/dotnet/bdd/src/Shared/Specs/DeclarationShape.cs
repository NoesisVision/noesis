using Microsoft.CodeAnalysis;

namespace NoesisVision.BddToolkit.Shared.Specs;

/// <summary>
/// A field that declares a rule, a manual process, an actor or a behavior. <see cref="Behavior"/> is
/// the method of a behavior, or of a rule's behavior; null when it is declared outside the source.
/// </summary>
internal sealed class DeclarationShape(IFieldSymbol field, DeclaredElement element, string name, string? ruleKind, IMethodSymbol? behavior)
{
    public IFieldSymbol Field { get; } = field;

    public DeclaredElement Element { get; } = element;

    public string Name { get; } = name;

    /// <summary>The name of the <c>RuleKind</c> member, for a rule.</summary>
    public string? RuleKind { get; } = ruleKind;

    public IMethodSymbol? Behavior { get; } = behavior;
}
