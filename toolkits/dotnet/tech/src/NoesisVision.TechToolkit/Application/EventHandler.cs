using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Application;

/// <summary>
/// Handles the events of <typeparamref name="TEvent"/>. As a <see cref="MessageHandler"/> it passes
/// an event of that type on to <see cref="Handle(TEvent)"/>, and throws <see cref="DesignError"/>
/// for a message of any other type.
/// </summary>
[TechnicalService]
public interface EventHandler<in TEvent> : MessageHandler
    where TEvent : Event
{
    Task MessageHandler.Handle(Message message)
    {
        if (!(message is TEvent @event))
            throw new DesignError($"{message.GetType().Name} is incompatible with {GetType().Name}");
        return Handle(@event);
    }

    Task Handle(TEvent @event);
}
