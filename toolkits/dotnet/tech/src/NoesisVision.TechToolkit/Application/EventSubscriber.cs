using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Application;

/// <summary>Throws <see cref="DesignError"/> for a message that is not a <typeparamref name="TEvent"/>.</summary>
[TechnicalService]
public interface EventSubscriber<in TEvent> : MessageHandler
    where TEvent : Event
{
    Task MessageHandler.Handle(Message message)
    {
        if (message is not TEvent @event)
            throw new DesignError($"{message.GetType().Name} is incompatible with {GetType().Name}");
        return Handle(@event);
    }

    Task Handle(TEvent @event);
}
