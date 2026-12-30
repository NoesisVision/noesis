using Dapper;
using MyCompany.ECommerce.Sales.Clients;
using MyCompany.ECommerce.Sales.Commons;
using MyCompany.ECommerce.Sales.Orders;
using MyCompany.ECommerce.Sales.Products;
using MyCompany.ECommerce.Sales.SalesChannels;
using NoesisVision.TechToolkit.Persistence.Dapper;
using NoesisVision.TechToolkit.Persistence.PostgreSql;
using NoesisVision.TechToolkit.Persistence.Transactions;
using static NoesisVision.TechToolkit.Persistence.PostgreSql.Sql;

namespace MyCompany.ECommerce.Sales.WholesaleOrdering;

[Layer("Adapters")]
[OutAdapter]
[ConnectsTo("SalesDB")]
internal sealed class SqlOrderDetailsFinder(DatabaseConnections connections) : OrderDetailsFinder
{
    private static readonly OrderRow.Table Orders = new();
    private static readonly OrderHeaderRow.Table Headers = new();
    private static readonly OrderItemRow.Table Items = new();

    private static readonly Statement FindOrder = Batch(
        Select(new { Headers.ClientId, IsPlaced = Orders.PlacedOn.IsNotNull() })
            .From(Orders).Join(Headers).On(Headers.Id == Orders.Id)
            .Where(Orders.Id == Param<Guid>("Id") && Headers.SalesChannel == Param<string>("SalesChannel")),
        Select(new { Items.ProductId, Items.Amount, Items.Unit, Items.AgreedPrice, Items.AgreedCurrency })
            .From(Items).Where(Items.OrderId == Param<Guid>("Id")).OrderBy(Items.ProductId, Items.Unit));

    public Task<OrderDetails?> Find(OrderId id) => connections.QueryMultiple(
        FindOrder,
        new { Id = id.Value, SalesChannel = SalesChannel.Wholesale.ToStoredName() },
        async results =>
        {
            var order = await results.ReadSingleOrDefaultAsync<OrderSummaryRow>();
            var items = await results.ReadAsync<ItemRow>();
            return order is null
                ? null
                : ReadData.Of("Order", id, () => new OrderDetails(
                    id, new ClientId(order.ClientId), order.IsPlaced, [.. items.Select(item => item.ToItemDto())]));
        });

    [Dto]
    private sealed record OrderSummaryRow(Guid ClientId, bool IsPlaced);

    [Dto]
    private sealed record ItemRow(Guid ProductId, int Amount, string Unit, decimal? AgreedPrice, string? AgreedCurrency)
    {
        public OrderItemDto ToItemDto() => new(
            new ProductId(ProductId),
            Amount,
            Unit.FromStoredName<AmountUnit>(),
            GetAgreedPrice());

        private Money? GetAgreedPrice()
        {
            if (AgreedPrice is not decimal price)
                return null;

            var currency = AgreedCurrency ?? throw new CorruptedDataError("An agreed price has no currency.");
            return new Money(price, currency.FromStoredName<Currency>());
        }
    }
}
