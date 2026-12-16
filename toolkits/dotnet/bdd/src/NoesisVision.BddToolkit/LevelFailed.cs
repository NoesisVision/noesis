using NoesisVision.Annotations.Logical;

namespace NoesisVision.BddToolkit;

/// <summary>
/// A failure of the level a scenario runs at, not of the domain: a behavior the driver cannot run,
/// or a request that failed other than with a refusal the driver knows. It fails the scenario at
/// once, a ThenThrows included.
/// </summary>
[ValueObject]
public abstract class LevelFailed(string behavior, string level, string message) : Exception(message)
{
    /// <summary>The name of the behavior.</summary>
    public string Behavior { get; } = behavior;

    /// <summary>The level of the driver, one of <see cref="DriverLevel"/>.</summary>
    public string Level { get; } = level;
}
