using Dapper;
using MyCompany.ECommerce.Sales.Clients;
using MyCompany.ECommerce.Sales.Commons;
using MyCompany.ECommerce.Sales.Orders;
using MyCompany.ECommerce.Sales.Products;
using MyCompany.ECommerce.Sales.SalesChannels;
using NoesisVision.Annotations.Logical;
using NoesisVision.TechToolkit.Persistence.Dapper;
using NoesisVision.TechToolkit.Persistence.Transactions;

namespace MyCompany.ECommerce.Sales.OnlineOrdering;

[Layer("Adapters")]
[OutAdapter]
[ConnectsTo("SalesDB")]
public class SqlOrderDetailsFinder(DatabaseConnections connections) : OrderDetailsFinder
{
    public Task<OrderDetails?> Find(OrderId id) => connections.QueryMultiple(
        """
        select client_id from order_headers where id = @Id and sales_channel = @SalesChannel;

        select product_id as ProductId, amount, agreed_price as Price, agreed_currency as Currency
        from order_items where order_id = @Id order by product_id, unit;
        """,
        new { Id = id.Value, SalesChannel = nameof(SalesChannel.OnlineSale) },
        async results =>
        {
            var clientId = await results.ReadSingleOrDefaultAsync<Guid?>();
            var quotes = await results.ReadAsync<QuoteRow>();
            return clientId is { } client
                ? new OrderDetails(id, new ClientId(client), [.. quotes.Select(quote => quote.ToDto())])
                : (OrderDetails?)null;
        });

    [Dto]
    private sealed record QuoteRow(Guid ProductId, int Amount, decimal Price, string Currency)
    {
        public QuoteDto ToDto() => new(new ProductId(ProductId), Amount, new Money(Price, Enum.Parse<Currency>(Currency)));
    }
}
