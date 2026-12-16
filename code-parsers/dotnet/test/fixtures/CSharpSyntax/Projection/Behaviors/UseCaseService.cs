using CSharpSyntax.Projection.Blocks;
using CSharpSyntax.Projection.Invocations;
using NoesisVision.Annotations.Logical;
using NoesisVision.TechToolkit.Application;

namespace CSharpSyntax.Projection.Behaviors;

/// <summary>An application service whose behaviors return the delegates that do the work.</summary>
[ApplicationService]
public static class UseCaseService
{
    [Behavior("Describe a number")]
    public static UseCase<int, string> Describe() => number => Task.FromResult(number.ToString());

    // The parameter is a dependency, no input; the calls of the use case are the behavior's.
    public static UseCase<string, ValueObjectBlock> Identify(ValueObjectBlock fallback) => text =>
    {
        Reached.ByUseCase();
        return Task.FromResult(fallback);
    };

    // A delegate of the scan: its type parameter takes the returned type's argument.
    public static Verdict<ValueObjectBlock> Accepts() => value => true;

    // A delegate outside the scan other than a use case: no inputs and no output.
    public static Func<int, int> Doubles() => number => number * 2;
}
