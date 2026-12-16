using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Messages;

/// <summary>Something that happened in the domain, which other parts of the system react to.</summary>
[ValueObject]
public interface DomainEvent : Message;
