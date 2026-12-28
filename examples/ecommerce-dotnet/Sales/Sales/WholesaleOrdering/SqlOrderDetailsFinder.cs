using Dapper;
using MyCompany.ECommerce.Sales.Clients;
using MyCompany.ECommerce.Sales.Commons;
using MyCompany.ECommerce.Sales.Orders;
using MyCompany.ECommerce.Sales.Products;
using MyCompany.ECommerce.Sales.SalesChannels;
using NoesisVision.TechToolkit.Persistence.Dapper;
using NoesisVision.TechToolkit.Persistence.Transactions;

namespace MyCompany.ECommerce.Sales.WholesaleOrdering;

[Layer("Adapters")]
[OutAdapter]
[ConnectsTo("SalesDB")]
internal sealed class SqlOrderDetailsFinder(DatabaseConnections connections) : OrderDetailsFinder
{
    public Task<OrderDetails?> Find(OrderId id) => connections.QueryMultiple(
        """
        select header.client_id as ClientId, orders.placed_on is not null as IsPlaced
        from orders join order_headers as header on header.id = orders.id
        where orders.id = @Id and header.sales_channel = @SalesChannel;

        select product_id as ProductId, amount, unit, agreed_price as AgreedPrice, agreed_currency as AgreedCurrency
        from order_items where order_id = @Id order by product_id, unit;
        """,
        new { Id = id.Value, SalesChannel = SalesChannel.Wholesale.ToStoredName() },
        async results =>
        {
            var order = await results.ReadSingleOrDefaultAsync<OrderRow>();
            var items = await results.ReadAsync<ItemRow>();
            return order is null
                ? null
                : new OrderDetails(id, new ClientId(order.ClientId), order.IsPlaced, [.. items.Select(item => item.ToItemDto())]);
        });

    [Dto]
    private sealed record OrderRow(Guid ClientId, bool IsPlaced);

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

            var currency = AgreedCurrency ?? throw new DesignError("An agreed price has its currency.");
            return new Money(price, currency.FromStoredName<Currency>());
        }
    }
}
