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

namespace MyCompany.ECommerce.Sales.OnlineOrdering;

[Layer("Adapters")]
[OutAdapter]
[ConnectsTo("SalesDB")]
internal sealed class SqlOrderDetailsFinder(DatabaseConnections connections) : OrderDetailsFinder
{
    private static readonly OrderHeaderRow.Table Headers = new();
    private static readonly OrderItemRow.Table Items = new();

    private static readonly Statement FindOrder = Batch(
        Select(Headers.ClientId).From(Headers)
            .Where(Headers.Id == Param<Guid>("Id") && Headers.SalesChannel == Param<string>("SalesChannel")),
        Select(new { Items.ProductId, Items.Amount, Price = Items.AgreedPrice, Currency = Items.AgreedCurrency })
            .From(Items).Where(Items.OrderId == Param<Guid>("Id")).OrderBy(Items.ProductId, Items.Unit));

    public Task<OrderDetails?> Find(OrderId id) => connections.QueryMultiple(
        FindOrder,
        new { Id = id.Value, SalesChannel = SalesChannel.OnlineSale.ToStoredName() },
        async results =>
        {
            var clientId = await results.ReadSingleOrDefaultAsync<Guid?>();
            var quotes = await results.ReadAsync<QuoteRow>();
            return clientId is Guid client
                ? new OrderDetails(id, new ClientId(client), [.. quotes.Select(quote => quote.ToQuoteDto())])
                : null;
        });

    [Dto]
    private sealed record QuoteRow(Guid ProductId, int Amount, decimal Price, string Currency)
    {
        public QuoteDto ToQuoteDto() => new(
            new ProductId(ProductId),
            Amount,
            new Money(Price, Currency.FromStoredName<Currency>()));
    }
}
