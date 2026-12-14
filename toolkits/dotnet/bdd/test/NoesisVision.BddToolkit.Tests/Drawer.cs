namespace NoesisVision.BddToolkit.Tests;

/// <summary>A building block that knows whether its scope has ended.</summary>
public sealed class Drawer(Account account) : IDisposable
{
    public bool Disposed { get; private set; }

    public int Count() => account.GetBalance();

    public void Dispose() => Disposed = true;
}
