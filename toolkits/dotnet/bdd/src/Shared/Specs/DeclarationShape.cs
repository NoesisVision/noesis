using Microsoft.CodeAnalysis;
using NoesisVision.Annotations.Logical;

namespace NoesisVision.BddToolkit.Shared.Specs;

/// <summary>
/// A field that declares a rule, a manual process, an actor or a behavior. <see cref="Behavior"/> is
/// the method of a behavior, or of a rule's behavior; null when it is declared outside the source.
/// <see cref="Subject"/> is the type that behavior runs on: the first parameter of its lambda, or the
/// use case its method returns.
/// </summary>
[ValueObject]
internal sealed class DeclarationShape(IFieldSymbol field, DeclaredElement element, string name, string? ruleKind, IMethodSymbol? behavior, ITypeSymbol? subject)
{
    public IFieldSymbol Field { get; } = field;

    public DeclaredElement Element { get; } = element;

    public string Name { get; } = name;

    /// <summary>The name of the <c>RuleKind</c> member, for a rule.</summary>
    public string? RuleKind { get; } = ruleKind;

    public IMethodSymbol? Behavior { get; } = behavior;

    public ITypeSymbol? Subject { get; } = subject;
}
