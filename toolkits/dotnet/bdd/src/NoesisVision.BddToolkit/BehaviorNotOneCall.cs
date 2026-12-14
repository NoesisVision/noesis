namespace NoesisVision.BddToolkit;

/// <summary>A behavior of a building block whose lambda is not one call of a method on its first parameter.</summary>
public sealed class BehaviorNotOneCall(string message) : Exception(message);
