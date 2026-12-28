using System.Collections.Concurrent;
using MyCompany.ECommerce.Sales.Orders;
using NoesisVision.BddToolkit;

namespace MyCompany.ECommerce.Sales.Specs.Support;

/// <summary>The outbox of the specs: it keeps every event the application announces.</summary>
public sealed class RecordingOutbox : OrderEventsOutbox
{
    private readonly ConcurrentQueue<OrderEvent> _events = [];

    public void Add(OrderEvent orderEvent) => _events.Enqueue(orderEvent);

    public IReadOnlyList<OrderEvent> AnnouncedAbout(OrderId orderId) =>
        [.. _events.Where(orderEvent => orderEvent.OrderId == orderId)];
}

/// <summary>Events the application announced, as a scenario run Via a driver sees them.</summary>
public static class AnnouncementBehaviors
{
    public static readonly Behavior<OrderId, IReadOnlyList<OrderEvent>> AnnouncementsAbout =
        Bdd.Behavior((RecordingOutbox outbox, OrderId orderId) => outbox.AnnouncedAbout(orderId));
}
