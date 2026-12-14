namespace NoesisVision.BddToolkit.Analyzers.Tests;

/// <summary>Code that the specs of a test run on: a block, a block of another type and an application service.</summary>
internal static class Support
{
    /// <summary>The usings a spec has.</summary>
    public const string Usings = """
        using NoesisVision.Annotations.Logical;
        using NoesisVision.BddToolkit;
        using NoesisVision.TechToolkit;
        using Xunit;

        namespace Specs;


        """;

    public const string Code = """
        public sealed class Account
        {
            public void Deposit(int amount) { }
            public int Balance() => 0;
            public static Account Open() => new();
        }

        public sealed class Till
        {
            public int Pay(int amount) => amount;
        }

        [ApplicationService]
        public static class Teller
        {
            public static UseCase<int, string> Describe() => number => Task.FromResult(number.ToString());
            internal static UseCase<int, string> Hidden() => number => Task.FromResult(number.ToString());
        }

        public static class NotAService
        {
            public static UseCase<int, string> Describe() => number => Task.FromResult(number.ToString());
        }

        public static class Behaviors
        {
            public static readonly Behavior<int, Nothing> Deposit = Bdd.Behavior((Account account, int amount) => account.Deposit(amount));
            public static readonly Behavior<int, string> Describe = Bdd.Behavior(Teller.Describe);
        }

        public static class Declarations
        {
            public static readonly Rule<int, Nothing> DepositsArePositive = Bdd.Rule(RuleKind.Validation).For(Behaviors.Deposit);
            public static readonly Rule<int, string> NumbersAreDescribed = Bdd.Rule(RuleKind.Computation).For(Behaviors.Describe);
            public static readonly ManualProcess Banking = Bdd.ManualProcess();
            public static readonly Actor Clerk = Bdd.Actor();
        }
        """;
}
