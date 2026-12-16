namespace NoesisVision.BddToolkit.Tests;

public sealed class Drawer(Account account) : IDisposable
{
    public bool Disposed { get; private set; }

    public int Count() => account.GetBalance();

    public void Dispose() => Disposed = true;
}
