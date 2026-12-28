using NoesisVision.Annotations.Logical;

namespace NoesisVision.BddToolkit;

/// <summary>
/// A scenario that failed: the message names it and lists its steps, each with its output, the failed one marked.
/// </summary>
[ValueObject]
public sealed class ScenarioFailed(string message, Exception? inner = null) : Exception(message, inner);
