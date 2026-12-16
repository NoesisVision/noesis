using NoesisVision.TechToolkit.Messages;

namespace NoesisVision.TechToolkit.Tests;

public sealed class Shipping : DomainEventHandler<OrderShipped>
{
    public List<OrderShipped> Handled { get; } = [];

    public Task Handle(OrderShipped domainEvent)
    {
        Handled.Add(domainEvent);
        return Task.CompletedTask;
    }
}
