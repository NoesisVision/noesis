namespace NoesisVision.BddToolkit.Tests;

/// <summary>A building block with two overloads of one method.</summary>
public sealed class Till
{
    public int Pay(int amount) => amount;

    public int Pay(long amount) => (int)amount * 10;
}
