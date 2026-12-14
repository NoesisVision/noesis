namespace NoesisVision.BddToolkit.Analyzers.Tests;

public sealed class BehaviorNotOneCallTests
{
    [Fact]
    public async Task ALambdaOfOneCallOnItsFirstParameterIsAccepted()
    {
        var analyzed = await Analysis.Spec(Support.Code + """
            public static class More
            {
                public static readonly Behavior<Nothing, int> Balance = Bdd.Behavior((Account account) => account.Balance());
            }
            """);

        Assert.Empty(analyzed.Errors);
        Assert.Empty(analyzed.Reported);
    }

    [Fact]
    public async Task ALambdaThatCallsAnotherOrMoreIsReported()
    {
        var analyzed = await Analysis.Spec(Support.Code + """
            public static class More
            {
                public static readonly Behavior<Nothing, Account> Opens = Bdd.Behavior((Account account) => Account.Open());
                public static readonly Behavior<Nothing, int> Twice = Bdd.Behavior((Account account) => account.Balance() + account.Balance());
            }
            """);

        Assert.Empty(analyzed.Errors);
        Assert.Equal(
        [
            "BDD104: The lambda of the behavior Opens is not one call of a method on its first parameter, so the behavior is unknown.",
            "BDD104: The lambda of the behavior Twice is not one call of a method on its first parameter, so the behavior is unknown.",
        ], analyzed.Reported);
    }
}
