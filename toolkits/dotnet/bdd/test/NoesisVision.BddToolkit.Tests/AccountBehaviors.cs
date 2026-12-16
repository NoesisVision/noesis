namespace NoesisVision.BddToolkit.Tests;

public static class AccountBehaviors
{
    public static readonly Behavior<int, Nothing> Deposit = Bdd.Behavior((Account account, int amount) => account.Deposit(amount));

    public static readonly Behavior<int, int> Withdraw = Bdd.Behavior((Account account, int amount) => account.Withdraw(amount));

    public static readonly Behavior<Nothing, int> GetBalance = Bdd.Behavior((Account account) => account.GetBalance());
}
