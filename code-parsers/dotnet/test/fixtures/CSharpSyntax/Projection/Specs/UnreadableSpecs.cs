using CSharpSyntax.Projection.Behaviors;
using NoesisVision.BddToolkit;
using NoesisVision.TechToolkit.Application;
using Xunit;

// Every shape the reader of specs cannot read: each is a warning of the model file, and what it
// concerns is left out; a behavior it cannot resolve is null.
namespace CSharpSyntax.Projection.Specs;

public sealed class UnreadableDeclarations
{
    private static RuleKind KindAtRunTime => RuleKind.Post;

    private static readonly Func<UseCase<int, string>> FactoryInAField = UseCaseService.Describe;

    /// <summary>NS2005: not a static readonly field.</summary>
    public Rule<Nothing, Nothing> InstanceRule = Bdd.Rule(RuleKind.Post).For(SpecBehaviors.EntryPointCommand);

    /// <summary>NS2006: a given name that is not a constant.</summary>
    public static readonly Actor NamedAtRunTime = Bdd.Actor(string.Concat("Run", "time"));

    /// <summary>NS2006: a kind that is not a constant.</summary>
    public static readonly Rule<Nothing, Nothing> KindNotConstant = Bdd.Rule(KindAtRunTime).For(SpecBehaviors.EntryPointCommand);

    /// <summary>NS2007: a rule without its behavior.</summary>
    public static readonly RuleBuilder WithoutBehavior = Bdd.Rule(RuleKind.Post);

    /// <summary>NS2008: the lambda calls no method on its first parameter.</summary>
    public static readonly Behavior<Nothing, BehaviorForms> NotOneCall = Bdd.Behavior((BehaviorForms forms) => BehaviorForms.StaticFactory());

    /// <summary>NS2009: neither a method group nor a lambda.</summary>
    public static readonly Behavior<int, string> NotAMethodGroup = Bdd.Behavior(FactoryInAField);

    /// <summary>Not initialized by Bdd.Behavior, so a step that names it has no behavior.</summary>
    public static readonly Behavior<int, string> Copied = SpecBehaviors.Describe;

    /// <summary>Not initialized by Bdd.Rule, so a scenario of it is not read: RuleIsACopy.</summary>
    public static readonly Rule<Nothing, Nothing> CopiedRule = SpecDeclarations.CommandsAreAccepted;

    /// <summary>Not initialized by Bdd.Actor, so a scenario with it is not read: ActorIsACopy.</summary>
    public static readonly Actor CopiedActor = SpecDeclarations.Clerk;

    /// <summary>A rule kept, its behavior null (NS2009): the behavior is not named by a field.</summary>
    public static readonly Rule<int, string> BehaviorAtRunTime = Bdd.Rule(RuleKind.Post).For(DescribeAtRunTime());

    /// <summary>NS2005: declared in a local.</summary>
    public static void DeclaresInALocal()
    {
        var actor = Bdd.Actor();
    }

    private static Behavior<int, string> DescribeAtRunTime() => SpecBehaviors.Describe;
}

public sealed class UnreadableScenarios
{
    private static Driver Driver => throw new NotSupportedException("The fixture is parsed, never run.");

    public static IEnumerable<object[]> Rows => [[1]];

    /// <summary>NS2001: kept in a local.</summary>
    [Fact]
    public async Task KeptInALocal()
    {
        Task scenario = Bdd.Scenario()
            .Rule(SpecDeclarations.CommandsAreAccepted).On(new BehaviorForms())
            .When("the command is sent")
            .Then("nothing is refused", true);
        await scenario;
    }

    /// <summary>NS2002: a hole that is a call.</summary>
    [Fact]
    public Task HoleIsACall() => Bdd.Scenario()
        .Rule(SpecDeclarations.CommandsAreAccepted).On(new BehaviorForms())
        .When($"the command is sent at {DateTime.Now.Hour}")
        .Then("nothing is refused", true);

    /// <summary>NS2002: a hole with a format.</summary>
    [Theory]
    [InlineData(1)]
    public Task HoleHasAFormat(int number) => Bdd.Scenario()
        .Rule(SpecDeclarations.DescriptionsAreDecimal).Via(Driver)
        .When($"{number:D3} is described", number)
        .Then("it is described", true);

    /// <summary>NS2003: the rule is not named by its field.</summary>
    [Fact]
    public Task RuleIsNotAField() => Bdd.Scenario()
        .Rule(RuleAtRunTime()).On(new BehaviorForms())
        .When("the command is sent")
        .Then("nothing is refused", true);

    /// <summary>NS2004: the actor is not named by its field.</summary>
    [Fact]
    public Task ActorIsNotAField() => Bdd.Scenario()
        .ManualProcess(SpecDeclarations.OrderingByHand).Via(Driver)
        .When("someone sends a command", new Actor("Someone"), SpecBehaviors.EntryPointCommand)
        .Then("the clerk describes a number", SpecDeclarations.Clerk, SpecBehaviors.Describe, 1);

    /// <summary>NS2006: a given name that is not a constant.</summary>
    [Fact]
    public Task NamedAtRunTime() => Bdd.Scenario(string.Concat("Run", "time"))
        .Rule(SpecDeclarations.CommandsAreAccepted).On(new BehaviorForms())
        .When("the command is sent")
        .Then("nothing is refused", true);

    /// <summary>Kept, two steps without a behavior: one named by a call (NS2009), one by a field not initialized by Bdd.Behavior (NS2009).</summary>
    [Fact]
    public Task BehaviorsNotResolved() => Bdd.Scenario()
        .ManualProcess(SpecDeclarations.OrderingByHand).Via(Driver)
        .When("the clerk describes a number", SpecDeclarations.Clerk, DescribeAtRunTime(), 1)
        .Then("the client reads the description", SpecDeclarations.Client, UnreadableDeclarations.Copied, 1);

    /// <summary>Kept without examples (NS2010): a theory with rows from a member.</summary>
    [Theory]
    [MemberData(nameof(Rows))]
    public Task RowsFromAMember(int number) => Bdd.Scenario()
        .Rule(SpecDeclarations.DescriptionsAreDecimal).Via(Driver)
        .When("<number> is described", number)
        .Then("it is described", true);

    /// <summary>NS2002: a text that is not a constant.</summary>
    [Fact]
    public Task TextAtRunTime() => Bdd.Scenario()
        .Rule(SpecDeclarations.CommandsAreAccepted).On(new BehaviorForms())
        .When(string.Concat("the command ", "is sent"))
        .Then("nothing is refused", true);

    /// <summary>NS2001: left as a statement.</summary>
    [Fact]
    public void LeftAsAStatement() => Bdd.Scenario()
        .Rule(SpecDeclarations.CommandsAreAccepted).On(new BehaviorForms())
        .When("the command is sent")
        .Then("nothing is refused", true);

    /// <summary>NS2003: a field that copies a rule.</summary>
    [Fact]
    public Task RuleIsACopy() => Bdd.Scenario()
        .Rule(UnreadableDeclarations.CopiedRule).On(new BehaviorForms())
        .When("the command is sent")
        .Then("nothing is refused", true);

    /// <summary>NS2003: a rule field that is not static readonly.</summary>
    [Fact]
    public Task RuleIsAnInstanceField() => Bdd.Scenario()
        .Rule(new UnreadableDeclarations().InstanceRule).On(new BehaviorForms())
        .When("the command is sent")
        .Then("nothing is refused", true);

    /// <summary>NS2004: a field that copies an actor.</summary>
    [Fact]
    public Task ActorIsACopy() => Bdd.Scenario()
        .ManualProcess(SpecDeclarations.OrderingByHand).Via(Driver)
        .When("the clerk sends a command", UnreadableDeclarations.CopiedActor, SpecBehaviors.EntryPointCommand)
        .Then("the clerk describes a number", SpecDeclarations.Clerk, SpecBehaviors.Describe, 1);

    /// <summary>NS2011: a step of the spec's own.</summary>
    [Fact]
    public Task StepOfItsOwn() => Bdd.Scenario()
        .Rule(SpecDeclarations.CommandsAreAccepted).On(new BehaviorForms())
        .GivenNothing()
        .When("the command is sent")
        .Then("nothing is refused", true);

    /// <summary>NS2012: two scenarios returned; the first is read.</summary>
    [Fact]
    public Task TwoScenarios()
    {
        if (DateTime.Now.Hour < 12)
            return Bdd.Scenario()
                .Rule(SpecDeclarations.CommandsAreAccepted).On(new BehaviorForms())
                .When("the command is sent in the morning")
                .Then("nothing is refused", true);
        return Bdd.Scenario()
            .Rule(SpecDeclarations.CommandsAreAccepted).On(new BehaviorForms())
            .When("the command is sent in the afternoon")
            .Then("nothing is refused", true);
    }

    /// <summary>NS2013: a method that returns a scenario but is no test.</summary>
    public Task NotATest() => Bdd.Scenario()
        .Rule(SpecDeclarations.CommandsAreAccepted).On(new BehaviorForms())
        .When("the command is sent")
        .Then("nothing is refused", true);

    private static Rule<Nothing, Nothing> RuleAtRunTime() => SpecDeclarations.CommandsAreAccepted;

    private static Behavior<int, string> DescribeAtRunTime() => SpecBehaviors.Describe;
}

public static class StepsOfTheSpec
{
    public static RuleOnSubject<Nothing, Nothing>.StartStage GivenNothing(this RuleOnSubject<Nothing, Nothing>.StartStage stage) => stage;
}
