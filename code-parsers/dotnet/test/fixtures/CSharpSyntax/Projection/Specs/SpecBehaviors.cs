using CSharpSyntax.Projection.Behaviors;
using CSharpSyntax.Projection.Blocks;
using NoesisVision.BddToolkit;

// The behaviors the specs name: a use case by its method group, behaviors of a block by a lambda.
namespace CSharpSyntax.Projection.Specs;

public static class SpecBehaviors
{
    public static readonly Behavior<int, string> Describe = Bdd.Behavior(UseCaseService.Describe);

    public static readonly Behavior<Nothing, Nothing> EntryPointCommand = Bdd.Behavior((BehaviorForms forms) => forms.EntryPointCommand());

    public static readonly Behavior<DtoBlock, DtoBlock> DtoInputAndOutput =
        Bdd.Behavior((BehaviorForms forms, DtoBlock dto) => forms.DtoInputAndOutput(dto));

    /// <summary>A second field of one method: one behavior.</summary>
    public static readonly Behavior<Nothing, Nothing> SameCommand = Bdd.Behavior((BehaviorForms forms) => forms.EntryPointCommand());

    /// <summary>A method of a type that is no building block: no behavior of the scan.</summary>
    public static readonly Behavior<Nothing, int> Counted = Bdd.Behavior((NoBlock counter) => counter.Count());
}
