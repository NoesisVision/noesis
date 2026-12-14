using CSharpSyntax.OtherProject.Projection;
using NoesisVision.BddToolkit;

// A behavior and a rule in the other artifact: a scenario in CSharpSyntax names them across it.
namespace CSharpSyntax.OtherProject.Specs;

public static class SpecsInOtherProject
{
    public static readonly Behavior<Nothing, Nothing> Target = Bdd.Behavior((BlockFromOtherProject block) => block.Target());

    public static readonly Rule<Nothing, Nothing> TargetsAreReached = Bdd.Rule(RuleKind.Coordination).For(Target);
}
