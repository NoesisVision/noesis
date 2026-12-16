namespace NoesisVision.BddToolkit.Analyzers.Tests;

public sealed class NotADeclaringFieldTests
{
    [Fact]
    public async Task DeclarationsInStaticReadonlyFieldsNamedByThoseFieldsAreAccepted()
    {
        var analyzed = await Analysis.Spec(Support.Code + """
            public sealed class Banking
            {
                [Fact]
                public Task TheClerkDeposits() => Bdd.Scenario()
                    .ManualProcess(Declarations.Banking).Via(DirectDriver.Of(new Account()))
                    .When("the clerk deposits 10", Declarations.Clerk, Behaviors.Deposit, 10)
                    .Then("the clerk deposits 5", Declarations.Clerk, Behaviors.Deposit, 5);
            }
            """);

        Assert.Empty(analyzed.Errors);
        Assert.Empty(analyzed.Reported);
    }

    [Fact]
    public async Task ADeclarationOutsideAStaticReadonlyFieldOrNamedOtherwiseIsReported()
    {
        var analyzed = await Analysis.Spec(Support.Code + """
            public sealed class Banking
            {
                public Actor InstanceActor = Bdd.Actor();

                public static readonly RuleBuilder WithoutBehavior = Bdd.Rule(RuleKind.Post);

                public static readonly Behavior<int, string> CopiedBehavior = Behaviors.Describe;

                public static void DeclaresInALocal()
                {
                    var actor = Bdd.Actor();
                }

                [Fact]
                public Task RuleIsNotAField() => Bdd.Scenario()
                    .Rule(RuleAtRunTime()).On(new Account())
                    .When("the client deposits 10", 10)
                    .Then("nothing is refused", true);

                [Fact]
                public Task ActorIsNotAField() => Bdd.Scenario()
                    .ManualProcess(Declarations.Banking).Via(DirectDriver.Of(new Account()))
                    .When("someone deposits 10", new Actor("Someone"), Behaviors.Deposit, 10)
                    .Then("nothing is refused", true);

                [Fact]
                public Task BehaviorIsACopy() => Bdd.Scenario()
                    .ManualProcess(Declarations.Banking).Via(DirectDriver.Of(new Account()))
                    .When("the clerk describes 1", Declarations.Clerk, CopiedBehavior, 1)
                    .Then("nothing is refused", true);

                private static Rule<int, Nothing> RuleAtRunTime() => Declarations.DepositsArePositive;
            }
            """);

        Assert.Empty(analyzed.Errors);
        Assert.Equal(
        [
            "BDD102: An actor is not the initializer of a static readonly field, so it is not read.",
            "BDD102: The rule WithoutBehavior names no behavior, as in Bdd.Rule(kind).For(behavior), so it is not read.",
            "BDD102: An actor is not the initializer of a static readonly field, so it is not read.",
            "BDD102: The rule or manual process of the scenario is not named by a static readonly field that declares it, so the scenario is not read.",
            "BDD102: The actor of the step is not named by a static readonly field that declares it, so the scenario is not read.",
            "BDD102: The field CopiedBehavior is not initialized by Bdd.Behavior, so the behavior is unknown.",
        ], analyzed.Reported);
    }

    [Fact]
    public async Task ABehaviorThatIsNeitherAMethodGroupNorALambdaIsReported()
    {
        var analyzed = await Analysis.Spec(Support.Code + """
            public static class More
            {
                private static readonly Func<UseCase<int, string>> Factory = Teller.Describe;

                public static readonly Behavior<int, string> Describe = Bdd.Behavior(Factory);
            }
            """);

        Assert.Empty(analyzed.Errors);
        Assert.Equal(["BDD102: The behavior Describe is neither a method group of an application service nor a lambda on a building block, so it is unknown."],
            analyzed.Reported);
    }
}
