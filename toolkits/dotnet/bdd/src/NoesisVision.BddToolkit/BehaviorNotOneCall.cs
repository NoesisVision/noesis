using NoesisVision.Annotations.Logical;

namespace NoesisVision.BddToolkit;

/// <summary>A behavior of a building block whose lambda is not one call of a method on its first parameter.</summary>
[ValueObject]
public sealed class BehaviorNotOneCall(string message) : Exception(message);
