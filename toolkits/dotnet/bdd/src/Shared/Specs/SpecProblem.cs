using Microsoft.CodeAnalysis;

namespace NoesisVision.BddToolkit.Shared.Specs;

/// <summary>A spec the reader cannot read, where and why. What it concerns is left out of the reading.</summary>
internal sealed class SpecProblem(SpecProblemKind kind, Location location, string message)
{
    public SpecProblemKind Kind { get; } = kind;

    public Location Location { get; } = location;

    public string Message { get; } = message;
}
