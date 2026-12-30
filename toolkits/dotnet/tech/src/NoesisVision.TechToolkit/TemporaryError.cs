using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit;

/// <summary>
/// Something that the application needs is not available now, e.g. another system does not answer. Nothing has taken
/// effect, so the same work can be repeated later. The message is for the log.
/// </summary>
[ValueObject]
public class TemporaryError(string message, Exception? cause = null) : Exception(message, cause);
