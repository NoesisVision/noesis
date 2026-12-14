namespace NoesisVision.BddToolkit.Tests;

public static class BankBehaviors
{
    public static readonly Behavior<string, int> Open = Bdd.Behavior(Bank.Open);

    /// <summary>A second declaration of the same behavior.</summary>
    public static readonly Behavior<string, int> OpenAgain = Bdd.Behavior(Bank.Open);

    public static readonly Behavior<int, Nothing> Close = Bdd.Behavior(Bank.Close);

    public static readonly Behavior<Nothing, string> Holder = Bdd.Behavior(Bank.Holder);

    public static readonly Behavior<long, Coin> Coin = Bdd.Behavior(Bank.Coin);
}
