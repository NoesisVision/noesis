using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Messages;

/// <summary>
/// Handles the domain events of <typeparamref name="TEvent"/>. As a <see cref="MessageHandler"/>
/// it passes an event of that type on to <see cref="Handle(TEvent)"/>, and throws
/// <see cref="DesignError"/> for a message of any other type.
/// </summary>
[TechnicalService]
public interface DomainEventHandler<in TEvent> : MessageHandler
    where TEvent : DomainEvent
{
    Task MessageHandler.Handle(Message message)
    {
        if (!(message is TEvent domainEvent))
            throw new DesignError($"{message.GetType().Name} is incompatible with {GetType().Name}");
        return Handle(domainEvent);
    }

    Task Handle(TEvent domainEvent);
}
