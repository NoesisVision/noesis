using System.Diagnostics.CodeAnalysis;
using MyCompany.ECommerce.Sales.OnlineOrdering;
using MyCompany.ECommerce.Sales.Orders;
using MyCompany.ECommerce.Sales.Pricing;
using MyCompany.ECommerce.Sales.SalesChannels;
using OnlineOrderDetailsFinder = MyCompany.ECommerce.Sales.OnlineOrdering.OrderDetailsFinder;
using WholesaleOrderDetailsFinder = MyCompany.ECommerce.Sales.WholesaleOrdering.OrderDetailsFinder;

namespace MyCompany.ECommerce.Sales.Specs.Support;

/// <summary>
/// The details of the orders that <see cref="InMemoryOrders"/> keeps, as each way of ordering reads them: only the
/// orders of its own sales channel.
/// </summary>
internal sealed class InMemoryOrderDetails(InMemoryOrders orders) : WholesaleOrderDetailsFinder, OnlineOrderDetailsFinder
{
    Task<AllOrderDetails?> WholesaleOrderDetailsFinder.Find(OrderId id) => Task.FromResult(
        TryGetDetails(id, SalesChannel.Wholesale, out var details) ? details : null);

    Task<OrderDetails?> OnlineOrderDetailsFinder.Find(OrderId id) => Task.FromResult(
        TryGetDetails(id, SalesChannel.OnlineSale, out var details) ? ToOnlineDetails(details) : null);

    private bool TryGetDetails(OrderId id, SalesChannel salesChannel, [NotNullWhen(true)] out AllOrderDetails? details) =>
        orders.TryGetDetails(id, out details) && details.SalesChannel == salesChannel;

    private static OrderDetails ToOnlineDetails(AllOrderDetails details)
    {
        var quotes = details.Items.Select(item => new Quote(
            item.ProductAmount,
            item.PriceAgreement.Price ?? throw new DesignError("Every item of an online order has its price.")));
        return new OrderDetails(details.Id, details.ClientId, [.. quotes.Select(quote => quote.ToDto())]);
    }
}
