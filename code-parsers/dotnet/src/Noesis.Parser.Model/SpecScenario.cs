namespace Noesis.Parser.Model;

/// <summary>A test method that returns a scenario: what it illustrates, its steps in order and the rows of a theory.</summary>
public sealed record SpecScenario(NodeId Node, string Name, SpecIllustrates Illustrates, IReadOnlyList<SpecStep> Steps, SpecExamples? Examples);
