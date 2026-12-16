using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit;

/// <summary>
/// A mistake in the code, not in the data or the request: a type registered twice, a message
/// given to a handler of another type. It is fixed in the code, never answered to a client.
/// </summary>
[ValueObject]
public class DesignError : Exception
{
    public DesignError(string message) : base(message) { }
    public DesignError(string message, Exception innerException) : base(message, innerException) { }
}
