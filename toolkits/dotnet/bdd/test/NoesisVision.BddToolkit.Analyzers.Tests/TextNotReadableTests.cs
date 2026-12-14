namespace NoesisVision.BddToolkit.Analyzers.Tests;

public sealed class TextNotReadableTests
{
    [Fact]
    public async Task ALiteralOrAnInterpolationOfParametersConstantsAndStaticMembersIsAccepted()
    {
        var analyzed = await Analysis.Spec(Support.Code + """
            public sealed class Deposits
            {
                private const int Ten = 10;
                private static readonly string Currency = "PLN";

                [Theory]
                [InlineData(5)]
                public Task ADepositIsBooked(int amount) => Bdd.Scenario()
                    .Rule(Declarations.DepositsArePositive).On(new Account())
                    .Given($"an account with {Ten} {Currency}", () => { })
                    .When($"the client deposits {amount}", amount)
                    .Then("nothing is refused", true);
            }
            """);

        Assert.Empty(analyzed.Errors);
        Assert.Empty(analyzed.Reported);
    }

    [Fact]
    public async Task AHoleThatIsACallOrHasAFormatAndATextAtRunTimeAreReported()
    {
        var analyzed = await Analysis.Spec(Support.Code + """
            public sealed class Deposits
            {
                [Fact]
                public Task HoleIsACall() => Bdd.Scenario()
                    .Rule(Declarations.DepositsArePositive).On(new Account())
                    .When($"the client deposits at {DateTime.Now.Hour}", 10)
                    .Then("nothing is refused", true);

                [Theory]
                [InlineData(5)]
                public Task HoleHasAFormat(int amount) => Bdd.Scenario()
                    .Rule(Declarations.DepositsArePositive).On(new Account())
                    .When($"the client deposits {amount:D3}", amount)
                    .Then("nothing is refused", true);

                [Fact]
                public Task TextAtRunTime() => Bdd.Scenario()
                    .Rule(Declarations.DepositsArePositive).On(new Account())
                    .When(string.Concat("the client ", "deposits"), 10)
                    .Then("nothing is refused", true);
            }
            """);

        Assert.Empty(analyzed.Errors);
        Assert.Equal(["BDD103", "BDD103", "BDD103"], analyzed.Diagnostics.Select(diagnostic => diagnostic.Id));
        Assert.Equal(["$\"the client deposits at {DateTime.Now.Hour}\"", "$\"the client deposits {amount:D3}\"", "string.Concat(\"the client \", \"deposits\")"],
            analyzed.At);
    }
}
