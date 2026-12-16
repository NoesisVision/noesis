using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Messages;

/// <summary>A message that a <see cref="MessageHandler"/> handles: a command or a domain event.</summary>
[ValueObject]
public interface Message;
