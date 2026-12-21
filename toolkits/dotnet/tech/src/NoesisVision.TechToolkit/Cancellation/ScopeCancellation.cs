using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Cancellation;

/// <summary>
/// Cancelled when any token given to <see cref="CancelWhen"/> is cancelled, or when the host stops and
/// <see cref="CancellationOptions.ShutdownGracePeriod"/> has passed.
/// </summary>
[TechnicalService]
public sealed class ScopeCancellation : CancellationProvider, IDisposable
{
    private readonly CancellationTokenSource _source;
    private List<CancellationTokenRegistration>? _registrations;

    /// <summary>A scope that shutdown does not cancel.</summary>
    public ScopeCancellation() : this(CancellationToken.None)
    {
    }

    internal ScopeCancellation(CancellationToken shutdown) =>
        _source = shutdown.CanBeCanceled ? CancellationTokenSource.CreateLinkedTokenSource(shutdown) : new();

    public CancellationToken Token => _source.Token;

    public void CancelWhen(CancellationToken token)
    {
        if (!token.CanBeCanceled)
            return;

        _registrations ??= [];
        _registrations.Add(token.UnsafeRegister(static source => ((CancellationTokenSource)source!).Cancel(), _source));
    }

    public void Dispose()
    {
        foreach (var registration in _registrations ?? [])
            registration.Dispose();
        _source.Dispose();
    }
}
