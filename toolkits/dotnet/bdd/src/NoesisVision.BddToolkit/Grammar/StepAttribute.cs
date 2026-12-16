using NoesisVision.Annotations.Logical;

namespace NoesisVision.BddToolkit.Grammar;

/// <summary>
/// A step. Within its call, the argument of the parameter <c>text</c> is the text, of the
/// parameter typed <see cref="Actor"/> the actor, and of the parameter typed
/// <see cref="Behavior{TInput, TOutput}"/> the behavior.
/// </summary>
[AttributeUsage(AttributeTargets.Method, Inherited = false)]
[ValueObject]
public sealed class StepAttribute(StepKind kind) : Attribute
{
    public StepKind Kind { get; } = kind;
}
