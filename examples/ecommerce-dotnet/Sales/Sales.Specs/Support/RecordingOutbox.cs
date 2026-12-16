using System.Collections.Concurrent;
using NoesisVision.BddToolkit;

namespace MyCompany.ECommerce.Sales.Specs.Support;

/// <summary>The outbox of the specs: it keeps every event the application announces.</summary>
public sealed class RecordingOutbox : OrderEventsOutbox
{
    private readonly ConcurrentQueue<OrderEvent> _events = [];

    public void Add(OrderEvent orderEvent) => _events.Enqueue(orderEvent);

    public IReadOnlyList<OrderEvent> AnnouncedAbout(Guid orderId) => [.. _events.Where(orderEvent => orderEvent.OrderId == orderId)];
}

/// <summary>Events the application announced, as a scenario run Via a driver sees them.</summary>
public static class AnnouncementBehaviors
{
    public static readonly Behavior<Guid, IReadOnlyList<OrderEvent>> AnnouncementsAbout =
        Bdd.Behavior((RecordingOutbox outbox, Guid orderId) => outbox.AnnouncedAbout(orderId));
}
