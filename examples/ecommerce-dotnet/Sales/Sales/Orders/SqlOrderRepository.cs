using MyCompany.ECommerce.Sales.SalesChannels;
using NoesisVision.Annotations.Logical;
using NoesisVision.TechToolkit.Application;
using NoesisVision.TechToolkit.Cancellation;
using NoesisVision.TechToolkit.Persistence.Transactions;

namespace MyCompany.ECommerce.Sales.Orders;

/// <summary>
/// Stores an order and its header apart, each with its own version, so that a new note does not conflict with a new
/// product. SqlOrderRepository.sql creates the tables.
/// </summary>
[Layer("Adapters")]
[OutAdapter]
[ConnectsTo("SalesDB")]
public partial class SqlOrderRepository(TransactionProvider transaction, CancellationProvider cancellation) : Order.Repository
{
    private readonly Orders _orders = new(transaction, cancellation);
    private readonly Headers _headers = new(transaction, cancellation);

    public async Task<Order> GetBy(OrderId id) =>
        await _orders.Find(id) ?? throw new NotFoundException("Order", id.Value);

    public Task Save(Order order) => _orders.Save(order);

    public async Task<OrderHeader> GetHeaderBy(OrderId id, SalesChannel salesChannel) =>
        await _headers.Find(id) is { } header && header.SalesChannel == salesChannel
            ? header
            : throw new NotFoundException("Order", id.Value);

    public Task Save(OrderHeader header) => _headers.Save(header);
}
