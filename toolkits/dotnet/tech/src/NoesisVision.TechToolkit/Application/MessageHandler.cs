using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Application;

/// <summary>Handles a message whose type is known only when it arrives.</summary>
[TechnicalService]
public interface MessageHandler
{
    Task Handle(Message message);
}
