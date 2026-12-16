using NoesisVision.Annotations.Logical;
using System.Collections.Generic;

namespace NoesisVision.BddToolkit.Shared.Specs;

[ValueObject]
internal sealed class SpecShapes
{
    public List<DeclarationShape> Declarations { get; } = [];

    public List<ScenarioShape> Scenarios { get; } = [];

    public List<SpecProblem> Problems { get; } = [];
}
