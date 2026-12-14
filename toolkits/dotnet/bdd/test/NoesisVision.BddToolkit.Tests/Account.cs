namespace NoesisVision.BddToolkit.Tests;

/// <summary>A building block the tests run behaviors on.</summary>
public sealed class Account
{
    private int _balance;

    public void Deposit(int amount)
    {
        if (amount <= 0) throw new Refused($"A deposit of {amount} is refused.");
        _balance += amount;
    }

    public int Withdraw(int amount)
    {
        if (amount > _balance) throw new Refused($"A withdrawal of {amount} is refused.");
        return _balance -= amount;
    }

    public int GetBalance() => _balance;
}
