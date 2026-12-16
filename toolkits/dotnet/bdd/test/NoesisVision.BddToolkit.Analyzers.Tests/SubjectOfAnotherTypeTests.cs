namespace NoesisVision.BddToolkit.Analyzers.Tests;

public sealed class SubjectOfAnotherTypeTests
{
    [Fact]
    public async Task ASubjectOfTheTypeTheBehaviorRunsOnIsAccepted()
    {
        var analyzed = await Analysis.Spec(Support.Code + """
            public sealed class Rules
            {
                private readonly object _unknown = new Account();

                [Fact]
                public Task OnABlock() => Bdd.Scenario()
                    .Rule(Declarations.DepositsArePositive).On(new Account())
                    .When("the client deposits 10", 10)
                    .Then("nothing is refused", true);

                [Fact]
                public Task OnAUseCase() => Bdd.Scenario()
                    .Rule(Declarations.NumbersAreDescribed).On(Teller.Describe())
                    .When("1 is described", 1)
                    .Then("nothing is refused", true);

                [Fact]
                public Task OnAnObject() => Bdd.Scenario()
                    .Rule(Declarations.DepositsArePositive).On(_unknown)
                    .When("the client deposits 10", 10)
                    .Then("nothing is refused", true);
            }
            """);

        Assert.Empty(analyzed.Errors);
        Assert.Empty(analyzed.Reported);
    }

    [Fact]
    public async Task ASubjectOfAnotherTypeIsReportedWithTheRuleAndBothTypes()
    {
        var analyzed = await Analysis.Spec(Support.Code + """
            public sealed class Rules
            {
                [Fact]
                public Task OnAnotherBlock() => Bdd.Scenario()
                    .Rule(Declarations.DepositsArePositive).On(new Till())
                    .When("the client deposits 10", 10)
                    .Then("nothing is refused", true);

                [Fact]
                public Task OnABlockForAUseCase() => Bdd.Scenario()
                    .Rule(Declarations.NumbersAreDescribed).On(new Account())
                    .When("1 is described", 1)
                    .Then("nothing is refused", true);
            }
            """);

        Assert.Empty(analyzed.Errors);
        Assert.Equal(
        [
            "BDD107: \"Deposits are positive\" runs on Account, not on Till.",
            "BDD107: \"Numbers are described\" runs on UseCase<int, string>, not on Account.",
        ], analyzed.Reported);
    }

    [Fact]
    public async Task TheSubjectIsTheTypeTheLambdaTakesNotTheTypeThatDeclaresTheMethod()
    {
        var analyzed = await Analysis.Spec(Support.Code + """
            public abstract class Ledger
            {
                public void Book(int amount) { }
            }

            public sealed class Savings : Ledger;

            public sealed class Checking : Ledger;

            public static class LedgerRules
            {
                public static readonly Behavior<int, Nothing> Save = Bdd.Behavior((Savings savings, int amount) => savings.Book(amount));
                public static readonly Rule<int, Nothing> SavingsArePositive = Bdd.Rule(RuleKind.Validation).For(Save);
            }

            public sealed class Rules
            {
                [Fact]
                public Task OnSavings() => Bdd.Scenario()
                    .Rule(LedgerRules.SavingsArePositive).On(new Savings())
                    .When("the client saves 10", 10)
                    .Then("nothing is refused", true);

                [Fact]
                public Task OnChecking() => Bdd.Scenario()
                    .Rule(LedgerRules.SavingsArePositive).On(new Checking())
                    .When("the client saves 10", 10)
                    .Then("nothing is refused", true);
            }
            """);

        Assert.Empty(analyzed.Errors);
        Assert.Equal(["BDD107: \"Savings are positive\" runs on Savings, not on Checking."], analyzed.Reported);
    }

    [Fact]
    public async Task ASubjectOfATypeParameterOrNullIsNotChecked()
    {
        var analyzed = await Analysis.Spec(Support.Code + """
            public sealed class Rules
            {
                [Fact]
                public Task OnNull() => Bdd.Scenario()
                    .Rule(Declarations.DepositsArePositive).On(null!)
                    .When("the client deposits 10", 10)
                    .Then("nothing is refused", true);

                public Task OnAny<TSubject>(TSubject subject) where TSubject : notnull => Bdd.Scenario()
                    .Rule(Declarations.DepositsArePositive).On(subject)
                    .When("the client deposits 10", 10)
                    .Then("nothing is refused", true);
            }

            public interface IDeposits
            {
                void Deposit(int amount);
            }

            public static class Generic<TBlock> where TBlock : IDeposits
            {
                public static readonly Behavior<int, Nothing> Deposit = Bdd.Behavior((TBlock block, int amount) => block.Deposit(amount));
                public static readonly Rule<int, Nothing> DepositsArePositive = Bdd.Rule(RuleKind.Validation).For(Deposit);
            }

            public sealed class GenericRules
            {
                [Fact]
                public Task OnTill() => Bdd.Scenario()
                    .Rule(Generic<IDeposits>.DepositsArePositive).On(new Till())
                    .When("the client deposits 10", 10)
                    .Then("nothing is refused", true);
            }
            """);

        Assert.Empty(analyzed.Errors);
        Assert.DoesNotContain(analyzed.Reported, reported => reported.StartsWith("BDD107"));
    }

    [Fact]
    public async Task ARuleOfAnotherProjectIsNotChecked()
    {
        var other = Analysis.Compile("Other", [("Other.cs", """
            using NoesisVision.BddToolkit;

            namespace Other;

            public sealed class Vault
            {
                public void Lock() { }
            }

            public static class VaultRules
            {
                public static readonly Behavior<Nothing, Nothing> Lock = Bdd.Behavior((Vault vault) => vault.Lock());
                public static readonly Rule<Nothing, Nothing> VaultsLock = Bdd.Rule(RuleKind.Validation).For(Lock);
            }
            """)]);
        var analyzed = await Analysis.Run([("Spec.cs", Support.Usings + Support.Code + """
            public sealed class Rules
            {
                [Fact]
                public Task OnTill() => Bdd.Scenario()
                    .Rule(Other.VaultRules.VaultsLock).On(new Till())
                    .When("the vault is locked")
                    .Then("nothing is refused", true);
            }
            """)], other);

        Assert.Empty(other.GetDiagnostics(TestContext.Current.CancellationToken).Where(diagnostic => diagnostic.Severity == Microsoft.CodeAnalysis.DiagnosticSeverity.Error));
        Assert.Empty(analyzed.Errors);
        Assert.Empty(analyzed.Reported);
    }
}
