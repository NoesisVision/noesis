using NoesisVision.Annotations.Logical;

namespace NoesisVision.BddToolkit;

/// <summary>
/// The step a behavior runs in. It grows without breaking drivers, or code that makes one.
/// </summary>
[ValueObject]
public sealed record StepContext
{
    /// <summary>Who acts; null in a rule scenario.</summary>
    public Actor? Actor { get; init; }

    public required string Text { get; init; }

    /// <summary>The token the scenario was started with.</summary>
    public CancellationToken CancellationToken { get; init; }
}
