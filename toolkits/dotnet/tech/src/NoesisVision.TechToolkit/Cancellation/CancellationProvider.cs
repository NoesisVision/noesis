using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Cancellation;

/// <summary>
/// The cancellation token of the current scope. Inject it where code waits on I/O, instead of passing a token through
/// every method.
/// </summary>
[TechnicalService]
public interface CancellationProvider
{
    CancellationToken Token { get; }
}
