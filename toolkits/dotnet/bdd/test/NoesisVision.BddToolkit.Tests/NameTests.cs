using System.Text.Json;
using NoesisVision.BddToolkit.Shared;
using static NoesisVision.BddToolkit.Tests.AccountBehaviors;

namespace NoesisVision.BddToolkit.Tests;

public sealed class NameTests
{
    private static readonly Rule<int, int> WithdrawalOfVIPClientIsFree = Bdd.Rule(RuleKind.Computation).For(Withdraw);
    private static readonly Rule<int, int> Given = Bdd.Rule(RuleKind.Post, "A withdrawal is booked").For(Withdraw);
    private static readonly ManualProcess Opening_an_account = Bdd.ManualProcess();
    private static readonly Actor B2BClient = Bdd.Actor("B2B client");
    private static readonly Actor AccountHolder = Bdd.Actor();

    // The table is shared with the C# parser, which names elements of the system model with the same file.
    public static TheoryData<string, string> Cases()
    {
        var cases = JsonSerializer.Deserialize<string[][]>(File.ReadAllText(Path.Combine(AppContext.BaseDirectory, "Sentence.cases.json")))!;
        return new(cases.Select(pair => (pair[0], pair[1])));
    }

    [Theory]
    [MemberData(nameof(Cases))]
    public void AnIdentifierIsNamedAsASentence(string identifier, string name) =>
        Assert.Equal(name, Sentence.FromIdentifier(identifier));

    [Fact]
    public void ElementsAreNamedByTheirFieldsUnlessTheSpecGivesTheName()
    {
        Assert.Equal("Withdrawal of VIP client is free", WithdrawalOfVIPClientIsFree.Name);
        Assert.Equal("A withdrawal is booked", Given.Name);
        Assert.Equal("Opening an account", Opening_an_account.Name);
        Assert.Equal("B2B client", B2BClient.Name);
        Assert.Equal("Account holder", AccountHolder.Name);
    }

    [Fact]
    public void ARuleCarriesItsKindAndBehavior()
    {
        Assert.Equal(RuleKind.Computation, WithdrawalOfVIPClientIsFree.Kind);
        Assert.Equal(Withdraw, WithdrawalOfVIPClientIsFree.Behavior);
    }

    [Fact]
    public void AScenarioIsNamedByItsTestMethodUnlessTheSpecGivesTheName()
    {
        Assert.Contains("Scenario \"A scenario is named by its test method unless the spec gives the name\"",
            FailureOf(() => Bdd.Scenario().Rule(Given).On(new Account()).When("w", 1).Then("t", false)));
        Assert.Contains("Scenario \"Withdrawal on an empty account\"",
            FailureOf(() => Bdd.Scenario("Withdrawal on an empty account").Rule(Given).On(new Account()).When("w", 1).Then("t", false)));
    }

    private static string FailureOf(Func<Task> scenario)
    {
        Action build = () => scenario();
        return Assert.Throws<ScenarioFailed>(build).Message;
    }
}
