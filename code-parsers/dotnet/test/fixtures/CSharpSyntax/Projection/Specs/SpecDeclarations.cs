using CSharpSyntax.Projection.Blocks;
using NoesisVision.BddToolkit;

// Rules, a manual process and actors: named by their field, or by the name the spec gives.
namespace CSharpSyntax.Projection.Specs;

public static class SpecDeclarations
{
    public static readonly Rule<Nothing, Nothing> CommandsAreAccepted = Bdd.Rule(RuleKind.Validation).For(SpecBehaviors.EntryPointCommand);

    public static readonly Rule<int, string> DescriptionsAreDecimal =
        Bdd.Rule(RuleKind.Computation, "Numbers are described in decimal").For(SpecBehaviors.Describe);

    public static readonly Rule<DtoBlock, DtoBlock> DTOChangesAreChecked = Bdd.Rule(RuleKind.StateChange).For(SpecBehaviors.DtoInputAndOutput);

    public static readonly ManualProcess OrderingByHand = Bdd.ManualProcess();

    public static readonly Actor Clerk = Bdd.Actor();

    public static readonly Actor Client = Bdd.Actor("B2B client");
}
