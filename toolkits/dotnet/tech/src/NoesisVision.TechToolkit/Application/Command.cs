using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Application;

/// <summary>The input of a use case that changes the state of the system.</summary>
[ValueObject]
public interface Command : Message;
