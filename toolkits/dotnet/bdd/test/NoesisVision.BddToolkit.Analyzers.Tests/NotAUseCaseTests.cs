namespace NoesisVision.BddToolkit.Analyzers.Tests;

public sealed class NotAUseCaseTests
{
    [Fact]
    public async Task AUseCaseOfAnApplicationServiceOfTheFieldsTypeIsAccepted()
    {
        var analyzed = await Analysis.Spec(Support.Code + """
            public static class More
            {
                public static readonly Behavior<int, string> Describe = Bdd.Behavior(Teller.Describe);
            }
            """);

        Assert.Empty(analyzed.Errors);
        Assert.Empty(analyzed.Reported);
    }

    [Fact]
    public async Task AMethodThatIsNotPublicOfNoApplicationServiceOrOfAnotherUseCaseIsReported()
    {
        var analyzed = await Analysis.Spec(Support.Code + """
            public sealed class More
            {
                public static readonly Behavior<int, string> Hidden = Bdd.Behavior(Teller.Hidden);
                public static readonly Behavior<int, string> NoService = Bdd.Behavior(NotAService.Describe);
                public static readonly Behavior<int, int> OtherOutput = Bdd.Behavior(Teller.Describe);
                public static readonly Behavior<int, string> NotStatic = Bdd.Behavior(new More().Instance);

                public UseCase<int, string> Instance() => number => Task.FromResult(number.ToString());
            }
            """);

        Assert.Empty(analyzed.Errors);
        Assert.Equal(
        [
            "BDD106: Teller.Hidden is not a public static method of an application service.",
            "BDD106: NotAService.Describe: NotAService is not marked [ApplicationService].",
            "BDD106: Teller.Describe returns UseCase<int, string>, not UseCase<int, int>.",
            "BDD106: More.Instance is not a public static method of an application service.",
        ], analyzed.Reported);
    }

    [Fact]
    public async Task AUseCaseWhoseTupleNamesDifferIsAccepted()
    {
        var analyzed = await Analysis.Spec(Support.Code + """
            [ApplicationService]
            public static class Pairing
            {
                public static UseCase<int, (int Number, string Text)> Pair() => number => Task.FromResult((number, number.ToString()));
            }

            public static class More
            {
                public static readonly Behavior<int, (int, string)> Unnamed = Bdd.Behavior(Pairing.Pair);
                public static readonly Behavior<int, (int Left, string Right)> Renamed = Bdd.Behavior(Pairing.Pair);
            }
            """);

        Assert.Empty(analyzed.Errors);
        Assert.Empty(analyzed.Reported);
    }
}
