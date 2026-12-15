using NoesisVision.Annotations.Logical;
using System.Collections.Generic;

namespace NoesisVision.BddToolkit.Shared.Specs;

/// <summary>What one syntax tree holds of specs: the declarations and scenarios read, and the problems of those that could not be.</summary>
[ValueObject]
internal sealed class SpecShapes
{
    public List<DeclarationShape> Declarations { get; } = [];

    public List<ScenarioShape> Scenarios { get; } = [];

    public List<SpecProblem> Problems { get; } = [];
}
