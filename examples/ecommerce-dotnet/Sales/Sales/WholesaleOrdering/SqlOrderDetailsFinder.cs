using Dapper;
using MyCompany.ECommerce.Sales.Orders;
using MyCompany.ECommerce.Sales.SalesChannels;
using NoesisVision.Annotations.Logical;
using NoesisVision.TechToolkit.Persistence.Dapper;
using NoesisVision.TechToolkit.Persistence.Transactions;

namespace MyCompany.ECommerce.Sales.WholesaleOrdering;

[Layer("Adapters")]
[OutAdapter]
[ConnectsTo("SalesDB")]
public class SqlOrderDetailsFinder(DatabaseConnections connections) : OrderDetailsFinder
{
    public Task<AllOrderDetails?> Find(OrderId id) => connections.QueryMultiple(
        """
        select id, max_total_cost as MaxTotalCost, currency, placed_on as PlacedOn, version
        from orders where id = @Id;

        select product_id as ProductId, unit, amount, agreed_price as AgreedPrice, agreed_currency as AgreedCurrency,
               agreement_expires_on as AgreementExpiresOn
        from order_items where order_id = @Id order by product_id, unit;

        select id, client_id as ClientId, sales_channel as SalesChannel, tax_id as TaxId, invoiced_name as InvoicedName,
               version
        from order_headers where id = @Id and sales_channel = @SalesChannel;

        select id, author_id as AuthorId, added_on as AddedOn, modified_on as ModifiedOn, text
        from order_notes where order_id = @Id order by added_on, id;
        """,
        new { Id = id.Value, SalesChannel = nameof(SalesChannel.Wholesale) },
        async results =>
        {
            var order = await results.ReadSingleOrDefaultAsync<OrderRow>();
            var items = await results.ReadAsync<OrderItemRow>();
            var header = await results.ReadSingleOrDefaultAsync<OrderHeaderRow>();
            var notes = await results.ReadAsync<OrderNoteRow>();
            return order is null || header is null
                ? null
                : new OrderRows(order, items.AsList()).ToDetails(new OrderHeaderRows(header, notes.AsList()).ToHeader());
        });
}
