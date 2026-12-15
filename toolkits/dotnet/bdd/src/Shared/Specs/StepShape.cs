using Microsoft.CodeAnalysis;
using NoesisVision.Annotations.Logical;

namespace NoesisVision.BddToolkit.Shared.Specs;

[ValueObject]
internal sealed class StepShape(StepShapeKind kind, string text, IFieldSymbol? actor, IMethodSymbol? behavior, Location location)
{
    public StepShapeKind Kind { get; } = kind;

    public string Text { get; } = text;

    public IFieldSymbol? Actor { get; } = actor;

    public IMethodSymbol? Behavior { get; } = behavior;

    public Location Location { get; } = location;
}
