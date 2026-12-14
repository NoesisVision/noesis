using NoesisVision.Annotations.Logical;
using NoesisVision.TechToolkit;

namespace CSharpSyntax.Projection.Behaviors;

/// <summary>An application service whose behavior returns the use case that does the work.</summary>
[ApplicationService]
public static class UseCaseService
{
    [Behavior("Describe a number")]
    public static UseCase<int, string> Describe() => number => Task.FromResult(number.ToString());
}
