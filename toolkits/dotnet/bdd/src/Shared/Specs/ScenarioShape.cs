using System.Collections.Generic;
using Microsoft.CodeAnalysis;
using NoesisVision.Annotations.Logical;

namespace NoesisVision.BddToolkit.Shared.Specs;

[ValueObject]
internal sealed class ScenarioShape(IMethodSymbol method, string name, IllustratedElement illustrates, IFieldSymbol illustrated, IReadOnlyList<StepShape> steps)
{
    public IMethodSymbol Method { get; } = method;

    public string Name { get; } = name;

    public IllustratedElement Illustrates { get; } = illustrates;

    public IFieldSymbol Illustrated { get; } = illustrated;

    public IReadOnlyList<StepShape> Steps { get; } = steps;
}
