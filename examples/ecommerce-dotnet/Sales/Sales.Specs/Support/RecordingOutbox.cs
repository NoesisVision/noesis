using System.Collections.Concurrent;
using MyCompany.ECommerce.Sales.Orders;

namespace MyCompany.ECommerce.Sales.Specs.Support;

internal sealed class RecordingOutbox : OrderEventsOutbox
{
    private readonly ConcurrentQueue<OrderEvent> _events = [];

    public void Add(OrderEvent orderEvent) => _events.Enqueue(orderEvent);

    public IReadOnlyList<OrderEvent> AnnouncedAbout(OrderId orderId) =>
        [.. _events.Where(orderEvent => orderEvent.OrderId == orderId)];
}

internal static class AnnouncementBehaviors
{
    public static readonly Behavior<OrderId, IReadOnlyList<OrderEvent>> AnnouncementsAbout =
        Bdd.Behavior((RecordingOutbox outbox, OrderId orderId) => outbox.AnnouncedAbout(orderId));
}
