using MyCompany.ECommerce.Sales.Clients;
using MyCompany.ECommerce.Sales.SalesChannels;
using NoesisVision.TechToolkit.Cancellation;
using NoesisVision.TechToolkit.Persistence.Transactions;

namespace MyCompany.ECommerce.Sales.Orders;

[Layer("Adapters")]
[OutAdapter]
[ConnectsTo("SalesDB")]
internal sealed partial class SqlOrderRepository(TransactionProvider transaction, CancellationProvider cancellation)
    : Order.Repository
{
    private readonly Orders _orders = new(transaction, cancellation);
    private readonly Headers _headers = new(transaction, cancellation);

    public async Task<(Order Order, ClientId ClientId)> GetWithClientBy(OrderId id, SalesChannel salesChannel) =>
        await _orders.FindWithClient(id, salesChannel) ?? throw new NotFoundException("Order", id.Value);

    public Task Save(Order order) => _orders.Save(order);

    public async Task<OrderHeader> GetHeaderBy(OrderId id, SalesChannel salesChannel) =>
        await _headers.Find(id) is OrderHeader header && header.SalesChannel == salesChannel
            ? header
            : throw new NotFoundException("Order", id.Value);

    public Task Save(OrderHeader header) => _headers.Save(header);
}
