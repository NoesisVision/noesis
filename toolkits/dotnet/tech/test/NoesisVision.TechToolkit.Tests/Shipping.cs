using NoesisVision.TechToolkit.Application;

namespace NoesisVision.TechToolkit.Tests;

public sealed class Shipping : EventSubscriber<OrderShipped>
{
    public List<OrderShipped> Handled { get; } = [];

    public Task Handle(OrderShipped domainEvent)
    {
        Handled.Add(domainEvent);
        return Task.CompletedTask;
    }
}
