using NoesisVision.Annotations.Logical;

namespace NoesisVision.BddToolkit;

[ValueObject]
public readonly struct RuleBuilder(RuleKind kind, string name)
{
    public Rule<TInput, TOutput> For<TInput, TOutput>(Behavior<TInput, TOutput> behavior) => new(name, kind, behavior);
}
