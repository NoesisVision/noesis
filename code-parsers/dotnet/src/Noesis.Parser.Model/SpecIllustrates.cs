namespace Noesis.Parser.Model;

/// <summary>The field of the rule or manual process a scenario illustrates.</summary>
public sealed record SpecIllustrates(SpecElementKind Element, NodeId Node);
