using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Application;

/// <summary>Handles a message whose type is known only at run time.</summary>
[TechnicalService]
public interface MessageHandler
{
    Task Handle(Message message);
}
