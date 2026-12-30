using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit;

/// <summary>
/// A mistake in the code, for certain. Never shown to a client. If wrong data can be the cause too, it is an
/// <see cref="ImpossibleStateError"/>.
/// </summary>
[ValueObject]
public class DesignError : Exception
{
    public DesignError(string message) : base(message) { }
    public DesignError(string message, Exception innerException) : base(message, innerException) { }
}
