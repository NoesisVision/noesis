namespace NoesisVision.BddToolkit.Analyzers.Tests;

public sealed class ScenarioNotReadableTests
{
    [Fact]
    public async Task AScenarioReturnedByItsTestMethodIsAccepted()
    {
        var analyzed = await Analysis.Spec(Support.Code + """
            public sealed class Deposits
            {
                [Fact]
                public Task ADepositIsBooked() => Bdd.Scenario()
                    .Rule(Declarations.DepositsArePositive).On(new Account())
                    .When("the client deposits 10", 10)
                    .Then("nothing is refused", true);

                [Fact]
                public Task ADepositIsBookedInABody()
                {
                    return Bdd.Scenario()
                        .Rule(Declarations.DepositsArePositive).On(new Account())
                        .When("the client deposits 10", 10)
                        .Then("nothing is refused", true);
                }
            }
            """);

        Assert.Empty(analyzed.Errors);
        Assert.Empty(analyzed.Reported);
    }

    [Fact]
    public async Task AScenarioKeptInALocalLeftAsAStatementOrReturnedTwiceIsReported()
    {
        var analyzed = await Analysis.Spec(Support.Code + """
            public sealed class Deposits
            {
                [Fact]
                public async Task KeptInALocal()
                {
                    Task scenario = Bdd.Scenario()
                        .Rule(Declarations.DepositsArePositive).On(new Account())
                        .When("the client deposits 10", 10)
                        .Then("nothing is refused", true);
                    await scenario;
                }

                [Fact]
                public void LeftAsAStatement() => Bdd.Scenario()
                    .Rule(Declarations.DepositsArePositive).On(new Account())
                    .When("the client deposits 10", 10)
                    .Then("nothing is refused", true);

                [Fact]
                public Task ReturnedTwice()
                {
                    if (DateTime.Now.Hour < 12)
                        return Bdd.Scenario()
                            .Rule(Declarations.DepositsArePositive).On(new Account())
                            .When("the client deposits 10 in the morning", 10)
                            .Then("nothing is refused", true);
                    return Bdd.Scenario()
                        .Rule(Declarations.DepositsArePositive).On(new Account())
                        .When("the client deposits 10 in the afternoon", 10)
                        .Then("nothing is refused", true);
                }
            }
            """);

        Assert.Empty(analyzed.Errors);
        Assert.Equal(
        [
            "BDD101: The scenario is not the value its test method returns, so it is not read.",
            "BDD101: The scenario is not the value its test method returns, so it is not read.",
            "BDD101: The test method ReturnedTwice returns more than one scenario; only the first is read.",
        ], analyzed.Reported);
    }

    [Fact]
    public async Task AStepOfTheSpecsOwnIsReported()
    {
        var analyzed = await Analysis.Spec(Support.Code + """
            public static class OwnSteps
            {
                public static RuleOnSubject<int, Nothing>.StartStage GivenNothing(this RuleOnSubject<int, Nothing>.StartStage stage) => stage;
            }

            public sealed class Deposits
            {
                [Fact]
                public Task ADepositIsBooked() => Bdd.Scenario()
                    .Rule(Declarations.DepositsArePositive).On(new Account())
                    .GivenNothing()
                    .When("the client deposits 10", 10)
                    .Then("nothing is refused", true);
            }
            """);

        Assert.Empty(analyzed.Errors);
        Assert.Equal(["BDD101: The call GivenNothing is not a step of the BDD toolkit that compiles, so the scenario is not read."],
            analyzed.Reported);
    }

    [Fact]
    public async Task AScenarioOfALocalFunctionOrOfAPropertyIsReported()
    {
        var analyzed = await Analysis.Spec(Support.Code + """
            public sealed class Deposits
            {
                private static Task Booked => Bdd.Scenario()
                    .Rule(Declarations.DepositsArePositive).On(new Account())
                    .When("the client deposits 10", 10)
                    .Then("nothing is refused", true);

                [Fact]
                public Task InALocalFunction()
                {
                    return Local();

                    Task Local() => Bdd.Scenario()
                        .Rule(Declarations.DepositsArePositive).On(new Account())
                        .When("the client deposits 10", 10)
                        .Then("nothing is refused", true);
                }

                [Fact]
                public Task OfAProperty() => Booked;
            }
            """);

        Assert.Empty(analyzed.Errors);
        Assert.Equal(
        [
            "BDD101: The scenario is not the value its test method returns, so it is not read.",
            "BDD101: The scenario is not the value its test method returns, so it is not read.",
        ], analyzed.Reported);
    }
}
