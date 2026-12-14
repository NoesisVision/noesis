namespace NoesisVision.BddToolkit.Analyzers.Tests;

public sealed class NotAConstantNameTests
{
    [Fact]
    public async Task AConstantValidNameIsAccepted()
    {
        var analyzed = await Analysis.Spec(Support.Code + """
            public static class Named
            {
                private const string Vip = "VIP client";

                public static readonly Actor B2BClient = Bdd.Actor("B2B client");
                public static readonly Actor VipClient = Bdd.Actor(Vip);
                public static readonly ManualProcess Opening = Bdd.ManualProcess("Opening an account");
            }
            """);

        Assert.Empty(analyzed.Errors);
        Assert.Empty(analyzed.Reported);
    }

    [Fact]
    public async Task ANameAtRunTimeANameThatIsNoElementNameAndAKindAtRunTimeAreReported()
    {
        var analyzed = await Analysis.Spec(Support.Code + """
            public sealed class Named
            {
                private static RuleKind KindAtRunTime => RuleKind.Post;

                public static readonly Actor AtRunTime = Bdd.Actor(string.Concat("Run", "time"));
                public static readonly Actor Dotted = Bdd.Actor("Sales.rep");
                public static readonly ManualProcess Padded = Bdd.ManualProcess(" Opening ");
                public static readonly Rule<int, Nothing> KindNotConstant = Bdd.Rule(KindAtRunTime).For(Behaviors.Deposit);

                [Fact]
                public Task Scenario() => Bdd.Scenario("A|B")
                    .Rule(Declarations.DepositsArePositive).On(new Account())
                    .When("the client deposits 10", 10)
                    .Then("nothing is refused", true);
            }
            """);

        Assert.Empty(analyzed.Errors);
        Assert.Equal(
        [
            "BDD105: The given name is not a constant string, so the actor is not read.",
            "BDD105: The name \"Sales.rep\" is no element name: it is empty, padded with whitespace, or has '.' or '|'.",
            "BDD105: The name \" Opening \" is no element name: it is empty, padded with whitespace, or has '.' or '|'.",
            "BDD105: The kind of the rule KindNotConstant is not a member of RuleKind, so the rule is not read.",
            "BDD105: The name \"A|B\" is no element name: it is empty, padded with whitespace, or has '.' or '|'.",
        ], analyzed.Reported);
    }

    [Fact]
    public async Task ARuleNameThatIsNoElementNameAndAKindThatIsNoMemberOfRuleKindAreReported()
    {
        var analyzed = await Analysis.Spec(Support.Code + """
            public static class Named
            {
                public static readonly Rule<int, Nothing> Dotted = Bdd.Rule(RuleKind.Validation, "Deposits.positive").For(Behaviors.Deposit);
                public static readonly Rule<int, Nothing> NoKind = Bdd.Rule((RuleKind)42).For(Behaviors.Deposit);
            }
            """);

        Assert.Empty(analyzed.Errors);
        Assert.Equal(
        [
            "BDD105: The name \"Deposits.positive\" is no element name: it is empty, padded with whitespace, or has '.' or '|'.",
            "BDD105: The kind of the rule NoKind is not a member of RuleKind, so the rule is not read.",
        ], analyzed.Reported);
    }
}
