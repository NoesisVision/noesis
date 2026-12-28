using static NoesisVision.BddToolkit.Tests.AccountBehaviors;

namespace NoesisVision.BddToolkit.Tests;

public sealed class ScenarioRunTests
{
    private static readonly Rule<int, int> BalanceNeverGoesBelowZero =
        Bdd.Rule(RuleKind.Validation).For(Withdraw);

    private static readonly ManualProcess Banking = Bdd.ManualProcess();
    private static readonly Actor AccountHolder = Bdd.Actor();

    private readonly Account _account = new();

    [Fact]
    public Task AWhenWithoutOutputKeepsTheErrorForThenThrows() => Bdd.Scenario()
        .Rule(BalanceNeverGoesBelowZero).On(_account)
        .Given("ten on the account", Deposit, 10)
        .When("the holder withdraws twenty", 20)
        .ThenThrows<Refused>("the withdrawal is refused")
        .And("the balance is still ten", _account.GetBalance() == 10);

    [Fact]
    public Task AWhenWithoutOutputThatSucceedsLetsTheThenRun() => Bdd.Scenario()
        .Rule(BalanceNeverGoesBelowZero).On(_account)
        .Given("ten on the account", Deposit, 10)
        .When("the holder withdraws four", 4)
        .Then("six are left", _account.GetBalance() == 6);

    [Fact]
    public void AWhenWithOutputFailsAtOnce()
    {
        var failed = Fails(() => Bdd.Scenario()
            .Rule(BalanceNeverGoesBelowZero).On(_account)
            .When("the holder withdraws twenty", 20, out var left)
            .Then("nothing is left", left == 0));

        Assert.IsType<Refused>(failed.InnerException);
        Assert.EndsWith(">>  When the holder withdraws twenty", failed.Message);
    }

    [Fact]
    public void ThenThrowsFailsOnAnotherError()
    {
        var failed = Fails(() => Bdd.Scenario()
            .Rule(BalanceNeverGoesBelowZero).On(_account)
            .When("the holder withdraws twenty", 20)
            .ThenThrows<ArgumentException>("the withdrawal is refused"));

        Assert.Contains("expected ArgumentException from \"When the holder withdraws twenty\", got Refused.", failed.Message);
        Assert.IsType<Refused>(failed.InnerException);
    }

    [Fact]
    public void ThenThrowsFailsWithoutAnError()
    {
        var failed = Fails(() => Bdd.Scenario()
            .Rule(BalanceNeverGoesBelowZero).On(_account)
            .Given("ten on the account", Deposit, 10)
            .When("the holder withdraws four", 4)
            .ThenThrows<Refused>("the withdrawal is refused"));

        Assert.Contains("expected Refused from \"When the holder withdraws four\", got no error.", failed.Message);
        Assert.Null(failed.InnerException);
    }

    [Fact]
    public Task ThenThrowsChecksTheContentOfTheError() => Bdd.Scenario()
        .Rule(BalanceNeverGoesBelowZero).On(_account)
        .When("the holder withdraws twenty", 20)
        .ThenThrows<Refused>("the refusal names the amount", error => error.Message.Contains("20"));

    [Fact]
    public void ThenThrowsFailsOnAnErrorThatDoesNotMatch()
    {
        var failed = Fails(() => Bdd.Scenario()
            .Rule(BalanceNeverGoesBelowZero).On(_account)
            .When("the holder withdraws twenty", 20)
            .ThenThrows<Refused>("the refusal names the amount", error => error.Message.Contains("30")));

        Assert.Contains("Refused from \"When the holder withdraws twenty\" does not match error => error.Message.Contains(\"30\")",
            failed.Message);
    }

    [Fact]
    public void AThenAfterAKeptErrorFailsAndNamesTheWhen()
    {
        var failed = Fails(() => Bdd.Scenario()
            .Rule(BalanceNeverGoesBelowZero).On(_account)
            .When("the holder withdraws twenty", 20)
            .Then("the balance is zero", _account.GetBalance() == 0));

        Assert.Contains("failed: \"When the holder withdraws twenty\" failed with Refused: A withdrawal of 20 is refused.",
            failed.Message);
        Assert.IsType<Refused>(failed.InnerException);
    }

    [Fact]
    public Task AScenarioHasMoreThanOneRound() => Bdd.Scenario()
        .Rule(BalanceNeverGoesBelowZero).Via(DirectDriver.Of(_account), TestContext.Current.CancellationToken)
        .Given("ten on the account", Deposit, 10)
        .When("the holder withdraws twenty", 20)
        .ThenThrows<Refused>("the withdrawal is refused")
        .When("the holder withdraws ten", 10, out var left)
        .Then("nothing is left", left == 0)
        .When("the holder withdraws one", 1)
        .ThenThrows<Refused>("the withdrawal is refused again");

    [Fact]
    public Task AConditionWrittenAsALambdaIsChecked() => Bdd.Scenario()
        .Rule(BalanceNeverGoesBelowZero).On(_account)
        .Given("ten on the account", Deposit, 10)
        .When("the holder withdraws four", 4)
        .Then("six are left", () => _account.GetBalance().Equals(6))
        .And("six are left after a while", () => Task.FromResult(_account.GetBalance() == 6))
        .And("six are left in the end", async () => await Task.FromResult(_account.GetBalance() == 6));

    [Fact]
    public void AFalseConditionWrittenAsALambdaFailsWhereverItStands()
    {
        Func<Task>[] scenarios =
        [
            () => AfterAWhen().Then("nothing is left", () => _account.Equals(null)),
            () => AfterAWhen().Then("nothing is left", () => Task.FromResult(_account.Equals(null))),
            () => AfterAWhenWithOutput().Then("nothing is left", () => _account.Equals(null)),
            () => AfterAWhenWithOutput().Then("nothing is left", () => Task.FromResult(_account.Equals(null))),
            () => AfterAThen().Then("nothing is left", () => _account.Equals(null)),
            () => AfterAThen().Then("nothing is left", () => Task.FromResult(_account.Equals(null))),
            () => AfterAThen().And("nothing is left", () => _account.Equals(null)),
            () => AfterAThen().And("nothing is left", () => Task.FromResult(_account.Equals(null))),
            () => AfterAThen().And("nothing is left", async () => await Task.FromResult(_account.Equals(null)))
        ];

        Assert.All(scenarios, scenario =>
        {
            var failed = Fails(scenario);
            Assert.Contains("_account.Equals(null)", failed.Message);
            Assert.Contains(" is false.", failed.Message);
        });

        RuleOnSubject<int, int>.WhenStage AfterAWhen() =>
            Bdd.Scenario().Rule(BalanceNeverGoesBelowZero).On(_account).When("the holder withdraws nothing", 0);
        RuleOnSubject<int, int>.WhenWithOutputStage AfterAWhenWithOutput() =>
            Bdd.Scenario().Rule(BalanceNeverGoesBelowZero).On(_account).When("the holder withdraws nothing", 0, out _);
        RuleOnSubject<int, int>.ThenStage AfterAThen() => AfterAWhen().Then("the account stays", true);
    }

    [Fact]
    public void AConditionThatThrowsFailsTheScenarioWithItsError()
    {
        var failed = Fails(() => Bdd.Scenario()
            .Rule(BalanceNeverGoesBelowZero).On(_account)
            .When("the holder withdraws nothing", 0)
            .Then("ten can be withdrawn", () => _account.Withdraw(10).Equals(0)));

        Assert.IsType<Refused>(failed.InnerException);
    }

    [Fact]
    public Task AnActionWithAnotherResultOnlyHasToSucceed() => Bdd.Scenario()
        .Rule(BalanceNeverGoesBelowZero).On(_account)
        .Given("ten on the account", Deposit, 10)
        .When("the holder withdraws four", 4)
        .Then("the holder can withdraw six more", () => _account.Withdraw(6));

    [Fact]
    public void AFailureNamesTheScenarioAndListsItsStepsWithTheFailedOneMarked()
    {
        var failed = Fails(() => Bdd.Scenario()
            .Rule(BalanceNeverGoesBelowZero).On(_account)
            .Given("ten on the account", Deposit, 10)
            .And("five more", Deposit, 5)
            .When("the holder withdraws four", 4, out var left)
            .Then("ten are left", left == 10)
            .And("the account is open", true));

        Assert.Equal("""
            Scenario "A failure names the scenario and lists its steps with the failed one marked" of rule "Balance never goes below zero" failed: left == 10 is false.
                Given ten on the account
                And five more
                When the holder withdraws four
                    output: 11
            >>  Then ten are left
            """.ReplaceLineEndings("\n"), failed.Message);
    }

    [Fact]
    public void AFailureShowsTheOutputOfEveryStepAlsoOfOneThatTheScenarioDoesNotTake()
    {
        var failed = Fails(() => Bdd.Scenario()
            .Rule(BalanceNeverGoesBelowZero).On(_account)
            .Given("ten on the account", Deposit, 10)
            .When("the holder withdraws four", 4)
            .Then("the balance is six", GetBalance, out var balance)
            .When("the holder withdraws one", 1)
            .ThenThrows<Refused>("the withdrawal is refused"));

        Assert.EndsWith("""
                Given ten on the account
                When the holder withdraws four
                    output: 6
                Then the balance is six
                    output: 6
                When the holder withdraws one
                    output: 5
            >>  Then the withdrawal is refused
            """.ReplaceLineEndings("\n"), failed.Message);
    }

    [Fact]
    public void AFailedStepKeepsTheOriginalErrorAsTheInnerOne()
    {
        var failed = Fails(() => Bdd.Scenario()
            .Rule(BalanceNeverGoesBelowZero).On(_account)
            .Given("a deposit of nothing", Deposit, 0)
            .When("the holder withdraws twenty", 20)
            .ThenThrows<Refused>("the withdrawal is refused"));

        Assert.StartsWith(
            "Scenario \"A failed step keeps the original error as the inner one\" of rule \"Balance never goes below zero\" failed: Refused: A deposit of 0 is refused.",
            failed.Message);
        Assert.Equal("A deposit of 0 is refused.", failed.InnerException?.Message);
    }

    [Fact]
    public void AProcessScenarioPassesTheActorTheTextAndTheTokenToTheDriver()
    {
        var driver = new RecordingDriver(_account);
        using var cancellation = new CancellationTokenSource();

        _ = (Task)Bdd.Scenario()
            .ManualProcess(Banking).Via(driver, cancellation.Token)
            .Given("the holder deposited ten", AccountHolder, Deposit, 10)
            .When("the holder withdraws four", AccountHolder, Withdraw, 4, out var left)
            .Then("six are left", left == 6);

        Assert.Equal(
            [
                new StepContext { Actor = AccountHolder, Text = "the holder deposited ten", CancellationToken = cancellation.Token },
                new StepContext { Actor = AccountHolder, Text = "the holder withdraws four", CancellationToken = cancellation.Token }
            ],
            driver.Contexts);
    }

    [Fact]
    public void ARuleScenarioHasNoActor()
    {
        var driver = new RecordingDriver(_account);

        _ = (Task)Bdd.Scenario()
            .Rule(BalanceNeverGoesBelowZero).Via(driver, TestContext.Current.CancellationToken)
            .Given("ten on the account", Deposit, 10)
            .When("the holder withdraws four", 4)
            .Then("the balance is six", GetBalance, out var balance)
            .And("it is six", balance == 6);

        Assert.All(driver.Contexts, context => Assert.Null(context.Actor));
        Assert.Equal(["ten on the account", "the holder withdraws four", "the balance is six"],
            driver.Contexts.Select(context => context.Text));
    }

    [Fact]
    public Task AManualProcessHasMoreThanOneActionInAWhen() => Bdd.Scenario()
        .ManualProcess(Banking).Via(DirectDriver.Of(_account), TestContext.Current.CancellationToken)
        .Given("the holder deposited ten", AccountHolder, Deposit, 10)
        .When("the holder withdraws four", AccountHolder, Withdraw, 4)
        .And("withdraws ten", AccountHolder, Withdraw, 10)
        .ThenThrows<Refused>("the second withdrawal is refused")
        .Then("the holder sees the balance", AccountHolder, GetBalance, out var balance)
        .And("it is six", balance == 6);

    [Fact]
    public void OnAnotherSubjectThanTheBehaviorOfTheRuleRunsOnIsRefused()
    {
        var refused = Assert.Throws<ArgumentException>(() => Bdd.Scenario().Rule(BalanceNeverGoesBelowZero).On("an account"));

        Assert.StartsWith("\"Balance never goes below zero\" runs on Account, not on String.", refused.Message);
    }

    [Fact]
    public void AnErrorOfTheMatchOfThenThrowsFailsTheScenario()
    {
        var failed = Fails(() => Bdd.Scenario()
            .Rule(BalanceNeverGoesBelowZero).On(_account)
            .When("the holder withdraws twenty", 20)
            .ThenThrows<Refused>("the refusal has a reason", error => error.InnerException!.Message != ""));

        Assert.Contains("error => error.InnerException!.Message != \"\" failed on Refused from \"When the holder withdraws twenty\": NullReferenceException",
            failed.Message);
        Assert.EndsWith(">>  Then the refusal has a reason", failed.Message);
    }

    [Fact]
    public void OnNothingIsRefused() =>
        Assert.Throws<ArgumentNullException>(() => Bdd.Scenario().Rule(BalanceNeverGoesBelowZero).On(null!));

    private static ScenarioFailed Fails(Func<Task> scenario)
    {
        Action build = () => scenario();
        return Assert.Throws<ScenarioFailed>(build);
    }
}
