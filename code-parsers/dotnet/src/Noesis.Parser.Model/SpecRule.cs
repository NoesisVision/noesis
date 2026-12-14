namespace Noesis.Parser.Model;

/// <summary>A field that declares a rule. <see cref="Behavior"/> is the method of its behavior, or null when it cannot be resolved.</summary>
public sealed record SpecRule(NodeId Node, string Name, SpecRuleKind Kind, NodeId? Behavior);
