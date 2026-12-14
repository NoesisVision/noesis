using System.Collections.Concurrent;
using MyCompany.ECommerce.Sales.Orders;

namespace MyCompany.ECommerce.Sales.Specs.Support;

/// <summary>
/// Orders in memory. Each test class has an application of its own, whose tests run one after
/// another; the concurrent dictionaries are ready for one application shared by the assembly.
/// </summary>
internal sealed class InMemoryOrders : Order.Repository
{
    private readonly ConcurrentDictionary<OrderId, Order> _orders = [];
    private readonly ConcurrentDictionary<OrderId, OrderHeader> _headers = [];

    public Task<Order> GetBy(OrderId id) => Task.FromResult(_orders[id]);

    public Task Save(Order order)
    {
        _orders[order.Id] = order;
        return Task.CompletedTask;
    }

    public Task<OrderHeader> GetHeaderBy(OrderId id) => Task.FromResult(_headers[id]);

    public Task Save(OrderHeader header)
    {
        _headers[header.Id] = header;
        return Task.CompletedTask;
    }
}
