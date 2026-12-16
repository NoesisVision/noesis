using NoesisVision.TechToolkit.Application;

namespace NoesisVision.BddToolkit.Tests;

public sealed class BehaviorDeclarationTests
{
    [Fact]
    public void AUseCaseIsNamedByItsAnnotationElseByItsMethod()
    {
        Behavior<string, int> open = Bdd.Behavior(Teller.Open);
        Behavior<int, int> count = Bdd.Behavior(Teller.Count);

        Assert.Equal("Open an account", open.Name);
        Assert.Equal(nameof(Teller.Count), count.Name);
        Assert.Equal(typeof(UseCase<int, int>), count.Subject);
    }

    [Fact]
    public void AMethodThatIsNoUseCaseOfAnApplicationServiceIsRefusedByName()
    {
        Assert.Equal("Teller.NotStatic is not a public static method of an application service.",
            Refusal(() => { Behavior<int, int> _ = Bdd.Behavior(new Teller().NotStatic); }));
        Assert.Equal("Teller.NotPublic is not a public static method of an application service.",
            Refusal(() => { Behavior<int, int> _ = Bdd.Behavior(Teller.NotPublic); }));
        Assert.Equal("NotAService.Count: NotAService is not marked [ApplicationService].",
            Refusal(() => { Behavior<int, int> _ = Bdd.Behavior(NotAService.Count); }));
        Assert.Equal("Teller.Count returns UseCase<int, int>, not UseCase<int, string>.",
            Refusal(() => { Behavior<int, string> _ = Bdd.Behavior(Teller.Count); }));
        var lambda = (Func<UseCase<int, int>>)(() => number => Task.FromResult(number));
        Assert.Equal($"{lambda.Method.DeclaringType?.Name}.{lambda.Method.Name} is not a public static method of an application service.",
            Refusal(() => { Behavior<int, int> _ = Bdd.Behavior(lambda); }));
    }

    [Fact]
    public void TwoDeclarationsOfOneMethodAreOneBehaviorAndOverloadsAreTwo()
    {
        Behavior<int, int> count = Bdd.Behavior(Teller.Count);
        Behavior<int, int> countAgain = Bdd.Behavior(Teller.Count);
        var deposit = Bdd.Behavior((Account account, int amount) => account.Deposit(amount));
        var depositAgain = Bdd.Behavior((Account account, int sum) => account.Deposit(sum));
        var payInt = Bdd.Behavior((Till till, int amount) => till.Pay(amount));
        var payLong = Bdd.Behavior((Till till, int amount) => till.Pay((long)amount));

        Assert.Equal(count, countAgain);
        Assert.Equal(count.GetHashCode(), countAgain.GetHashCode());
        Assert.Equal(deposit, depositAgain);
        Assert.Equal(deposit.GetHashCode(), depositAgain.GetHashCode());
        Assert.NotEqual(payInt, payLong);
        Assert.Equal(Bdd.Rule(RuleKind.Validation, "Counts double").For(count),
            Bdd.Rule(RuleKind.Validation, "Counts double").For(countAgain));
        Assert.Equal(Bdd.Rule(RuleKind.Validation, "Deposits add up").For(deposit),
            Bdd.Rule(RuleKind.Validation, "Deposits add up").For(depositAgain));
    }

    [Fact]
    public void ALambdaThatIsNotOneCallOnItsFirstParameterIsRefused()
    {
        var other = new Account();

        Assert.Throws<BehaviorNotOneCall>(() => Bdd.Behavior((Account account, int amount) => account.Withdraw(amount) + 1));
        Assert.Throws<BehaviorNotOneCall>(() => Bdd.Behavior((Account account, int amount) => other.Withdraw(amount)));
    }

    [Fact]
    public void ARuleOnASubjectOfAnotherTypeIsRefusedWithBothTypes()
    {
        var rule = Bdd.Rule(RuleKind.Validation, "Deposits are positive").For(AccountBehaviors.Deposit);

        var refused = Assert.Throws<ArgumentException>(() => Bdd.Scenario().Rule(rule).On(new Till()));

        Assert.StartsWith("\"Deposits are positive\" runs on Account, not on Till.", refused.Message);
    }

    [Fact]
    public async Task ADirectDriverFindsTheSubjectByTheTypeTheBehaviorRunsOn()
    {
        var account = new Account();
        var driver = DirectDriver.Of(new Till(), account, (UseCase<int, int>)(number => Task.FromResult(number * 3)));
        var context = new StepContext { Text = "a step" };

        await driver.Execute(AccountBehaviors.Deposit, 5, context);
        var counted = await driver.Execute<int, int>(Bdd.Behavior(Teller.Count), 2, context);

        Assert.Equal(5, account.GetBalance());
        Assert.Equal(6, counted);
    }

    private static string Refusal(Action declare) => Assert.Throws<BehaviorNotAUseCase>(declare).Message;
}
