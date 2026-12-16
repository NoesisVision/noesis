using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Application;

/// <summary>Something that happened in the system, which other parts of the system react to.</summary>
[ValueObject]
public interface Event : Message;
