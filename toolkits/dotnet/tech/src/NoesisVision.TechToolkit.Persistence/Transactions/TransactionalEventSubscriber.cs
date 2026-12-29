using NoesisVision.Annotations.Logical;
using NoesisVision.TechToolkit.Application;

namespace NoesisVision.TechToolkit.Persistence.Transactions;

/// <summary>Commits when the subscriber completes, rolls back when it throws.</summary>
[TechnicalService]
public sealed class TransactionalEventSubscriber<TEvent>(EventSubscriber<TEvent> inner, UnitOfWork unitOfWork)
    : EventSubscriber<TEvent>
    where TEvent : Event
{
    public Task Handle(TEvent @event) =>
        unitOfWork.Execute(() => inner.Handle(@event));
}
