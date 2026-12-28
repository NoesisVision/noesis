using MyCompany.ECommerce.Sales.Orders;
using MyCompany.ECommerce.Sales.SalesChannels;
using Online = MyCompany.ECommerce.Sales.OnlineOrdering;
using Wholesale = MyCompany.ECommerce.Sales.WholesaleOrdering;

namespace MyCompany.ECommerce.Sales.Specs.Support;

/// <summary>
/// The details of the orders that <see cref="InMemoryOrders"/> keeps, as each way of ordering reads them: only the
/// orders of its own sales channel.
/// </summary>
internal sealed class InMemoryOrderDetails(InMemoryOrders orders) : Wholesale.OrderDetailsFinder, Online.OrderDetailsFinder
{
    Task<Wholesale.OrderDetails?> Wholesale.OrderDetailsFinder.Find(OrderId id) => Task.FromResult(
        orders.TryGetStored(id, SalesChannel.Wholesale, out var rows, out var header)
            ? new Wholesale.OrderDetails(
                id,
                header.ClientId,
                IsPlaced: rows.Root.PlacedOn is not null,
                [.. rows.Items.Select(row => ToWholesaleItem(row.ToItem()))])
            : null);

    private static Wholesale.OrderItemDto ToWholesaleItem(Order.Item item) => new(
        item.ProductAmount.ProductId,
        item.ProductAmount.Amount.Value,
        item.ProductAmount.Amount.Unit,
        item.PriceAgreement.Price);

    Task<Online.OrderDetails?> Online.OrderDetailsFinder.Find(OrderId id) => Task.FromResult(
        orders.TryGetStored(id, SalesChannel.OnlineSale, out var rows, out var header)
            ? new Online.OrderDetails(id, header.ClientId, [.. rows.Items.Select(row => ToOnlineQuote(row.ToItem()))])
            : null);

    private static Online.QuoteDto ToOnlineQuote(Order.Item item) => new(
        item.ProductAmount.ProductId,
        item.ProductAmount.Amount.Value,
        item.PriceAgreement.Price ?? throw new DesignError("Every item of an online order has its price."));
}
