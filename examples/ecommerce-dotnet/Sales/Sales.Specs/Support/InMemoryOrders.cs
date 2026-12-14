using MyCompany.ECommerce.Sales.Orders;

namespace MyCompany.ECommerce.Sales.Specs.Support;

internal sealed class InMemoryOrders : Order.Repository
{
    private readonly Dictionary<OrderId, Order> _orders = [];
    private readonly Dictionary<OrderId, OrderHeader> _headers = [];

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
