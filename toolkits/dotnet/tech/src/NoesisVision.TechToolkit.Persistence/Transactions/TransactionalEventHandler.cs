using NoesisVision.Annotations.Logical;
using NoesisVision.TechToolkit.Application;

namespace NoesisVision.TechToolkit.Persistence.Transactions;

/// <summary>Commits when the handler completes, rolls back when it throws.</summary>
[TechnicalService]
public sealed class TransactionalEventHandler<TEvent>(Application.EventHandler<TEvent> inner, UnitOfWork unitOfWork)
    : Application.EventHandler<TEvent>
    where TEvent : Event
{
    public Task Handle(TEvent @event) =>
        unitOfWork.Execute(() => inner.Handle(@event));
}
