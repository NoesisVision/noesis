using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit;

/// <summary>A mistake in the code. Never shown to a client.</summary>
[ValueObject]
public class DesignError : Exception
{
    public DesignError(string message) : base(message) { }
    public DesignError(string message, Exception innerException) : base(message, innerException) { }
}
