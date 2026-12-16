using Microsoft.CodeAnalysis;
using NoesisVision.Annotations.Logical;

namespace NoesisVision.BddToolkit.Shared.Specs;

[ValueObject]
internal sealed class SpecProblem(SpecProblemKind kind, Location location, string message)
{
    public SpecProblemKind Kind { get; } = kind;

    public Location Location { get; } = location;

    public string Message { get; } = message;
}
