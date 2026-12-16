using NoesisVision.Annotations.Logical;

namespace NoesisVision.BddToolkit;

/// <summary>A business rule and the behavior it is about.</summary>
[ValueObject]
public sealed record Rule<TInput, TOutput>(string Name, RuleKind Kind, Behavior<TInput, TOutput> Behavior);
