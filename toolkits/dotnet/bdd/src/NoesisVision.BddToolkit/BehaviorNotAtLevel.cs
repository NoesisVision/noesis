using NoesisVision.Annotations.Logical;

namespace NoesisVision.BddToolkit;

/// <summary>
/// A behavior a driver cannot run at its level: no endpoint, no service, no building block.
/// Skipping the step would hide the gap.
/// </summary>
[ValueObject]
public sealed class BehaviorNotAtLevel(string behavior, string level, string reason)
    : LevelFailed(behavior, level, $"\"{behavior}\" cannot run at the {level} level: {reason}.");
