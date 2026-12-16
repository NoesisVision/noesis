namespace NoesisVision.BddToolkit.Tests;

public sealed class Till
{
    public int Pay(int amount) => amount;

    public int Pay(long amount) => (int)amount * 10;
}
