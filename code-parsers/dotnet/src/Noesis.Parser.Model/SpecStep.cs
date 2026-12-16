namespace Noesis.Parser.Model;

/// <summary>
/// One step of a scenario: an <c>And</c> takes the kind of its stage. <see cref="Actor"/> is the
/// field of the actor, <see cref="Behavior"/> the method of the behavior, the rule's for a
/// <c>When</c> of a rule scenario; null for a step without one.
/// </summary>
public sealed record SpecStep(SpecStepKind Kind, string Text, NodeId? Actor, NodeId? Behavior, SourceSpan Location);
