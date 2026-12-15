using Microsoft.CodeAnalysis;
using NoesisVision.Annotations.Logical;

namespace NoesisVision.BddToolkit.Shared.Specs;

/// <summary>
/// One step: its kind, its text with the holes rendered, the field of its actor and the method of
/// its behavior. The location runs from the step's method name to the end of its call.
/// </summary>
[ValueObject]
internal sealed class StepShape(StepShapeKind kind, string text, IFieldSymbol? actor, IMethodSymbol? behavior, Location location)
{
    public StepShapeKind Kind { get; } = kind;

    public string Text { get; } = text;

    public IFieldSymbol? Actor { get; } = actor;

    public IMethodSymbol? Behavior { get; } = behavior;

    public Location Location { get; } = location;
}
