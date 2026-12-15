using Microsoft.CodeAnalysis;
using NoesisVision.Annotations.Logical;

namespace NoesisVision.BddToolkit.Shared.Specs;

[ValueObject]
internal sealed class DeclarationShape(IFieldSymbol field, DeclaredElement element, string name, string? ruleKind, IMethodSymbol? behavior, ITypeSymbol? subject)
{
    public IFieldSymbol Field { get; } = field;

    public DeclaredElement Element { get; } = element;

    public string Name { get; } = name;

    public string? RuleKind { get; } = ruleKind;

    public IMethodSymbol? Behavior { get; } = behavior;

    public ITypeSymbol? Subject { get; } = subject;
}
