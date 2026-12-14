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

    /// <summary>Agrees with <see cref="CommandsAreAccepted"/> on name, kind and behavior: one rule.</summary>
    public static readonly Rule<Nothing, Nothing> CommandsAreAcceptedToo =
        Bdd.Rule(RuleKind.Validation, "Commands are accepted").For(SpecBehaviors.SameCommand);

    /// <summary>Its behavior is no behavior of the scan, so the rule and its scenarios are dropped.</summary>
    public static readonly Rule<Nothing, int> CountsAreKept = Bdd.Rule(RuleKind.Post).For(SpecBehaviors.Counted);

    /// <summary>A given name with a dot is no element name: the field's name is used. It has no scenario.</summary>
    public static readonly Rule<int, string> SettingsAreRead = Bdd.Rule(RuleKind.Configuration, "Settings.are read").For(SpecBehaviors.Describe);

    public static readonly ManualProcess OrderingByHand = Bdd.ManualProcess();

    public static readonly Actor Clerk = Bdd.Actor();

    public static readonly Actor Client = Bdd.Actor("B2B client");
}
