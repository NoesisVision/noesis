using System.Collections.Concurrent;
using System.Diagnostics.CodeAnalysis;
using MyCompany.ECommerce.Sales.Orders;
using MyCompany.ECommerce.Sales.SalesChannels;

namespace MyCompany.ECommerce.Sales.Specs.Support;

/// <summary>
/// Orders in memory. Each test class has an application of its own, whose tests run one after
/// another; the concurrent dictionaries are ready for one application shared by the assembly.
/// </summary>
internal sealed class InMemoryOrders : Order.Repository
{
    private readonly ConcurrentDictionary<OrderId, Order> _orders = [];
    private readonly ConcurrentDictionary<OrderId, OrderHeader> _headers = [];

    public Task<Order> GetBy(OrderId id) =>
        _orders.TryGetValue(id, out var order) ? Task.FromResult(order) : throw new NotFoundException("Order", id.Value);

    public Task Save(Order order)
    {
        _orders[order.Id] = order;
        return Task.CompletedTask;
    }

    public Task<OrderHeader> GetHeaderBy(OrderId id, SalesChannel salesChannel) =>
        _headers.TryGetValue(id, out var header) && header.SalesChannel == salesChannel
            ? Task.FromResult(header)
            : throw new NotFoundException("Order", id.Value);

    public Task Save(OrderHeader header)
    {
        _headers[header.Id] = header;
        return Task.CompletedTask;
    }

    /// <summary>
    /// The order read from the rows that SqlOrderRepository would store. An order kept here is never loaded again, so
    /// its new state changes are all its changes, and its rows are those changes applied.
    /// </summary>
    public bool TryGetDetails(OrderId id, [NotNullWhen(true)] out AllOrderDetails? details)
    {
        details = null;
        if (!_orders.TryGetValue(id, out var order) || !_headers.TryGetValue(id, out var header))
            return false;

        OrderRows? rows = null;
        foreach (var stateChange in order.NewStateChanges)
            rows = OrderRows.Apply(rows, stateChange);

        details = rows?.ToDetails(header);
        return details is not null;
    }
}
