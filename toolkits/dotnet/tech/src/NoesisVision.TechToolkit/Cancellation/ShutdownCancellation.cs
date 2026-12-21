using Microsoft.Extensions.Hosting;
using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Cancellation;

/// <summary>Cancelled when the host stops and the grace period has passed. Never cancelled without a host.</summary>
[TechnicalService]
internal sealed class ShutdownCancellation : IDisposable
{
    private readonly CancellationTokenSource _source = new();
    private readonly CancellationTokenRegistration _stopping;

    public ShutdownCancellation(IHostApplicationLifetime? lifetime, TimeSpan gracePeriod) =>
        _stopping = lifetime?.ApplicationStopping.Register(() =>
        {
            if (gracePeriod > TimeSpan.Zero)
                _source.CancelAfter(gracePeriod);
            else
                _source.Cancel();
        }) ?? default;

    public CancellationToken Token => _source.Token;

    public void Dispose()
    {
        _stopping.Dispose();
        _source.Dispose();
    }
}
