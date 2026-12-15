using Microsoft.CodeAnalysis;
using NoesisVision.Annotations.Logical;

namespace NoesisVision.BddToolkit.Shared.Specs;

/// <summary>A spec the reader cannot read, where and why. What it concerns is left out of the reading.</summary>
[ValueObject]
internal sealed class SpecProblem(SpecProblemKind kind, Location location, string message)
{
    public SpecProblemKind Kind { get; } = kind;

    public Location Location { get; } = location;

    public string Message { get; } = message;
}
