namespace NoesisVision.BddToolkit;

/// <summary>A scenario that failed: the message names it and lists its steps, the failed one marked.</summary>
public sealed class ScenarioFailed(string message, Exception? inner = null) : Exception(message, inner);
