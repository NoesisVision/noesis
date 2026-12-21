using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit;

/// <summary>A broken business rule. The client sees its message.</summary>
[ValueObject]
public class DomainError : Exception
{
    public DomainError() { }
    public DomainError(string message) : base(message) { }
}
