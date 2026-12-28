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
    Task<AllOrderDetails?> WholesaleOrderDetailsFinder.Find(OrderId id) =>
        Task.FromResult(DetailsOf(id, SalesChannel.Wholesale));

    Task<OrderDetails?> OnlineOrderDetailsFinder.Find(OrderId id) => Task.FromResult(
        DetailsOf(id, SalesChannel.OnlineSale) is { } details
            ? new OrderDetails(
                details.Id,
                details.ClientId,
                [.. details.Items.Select(item => new Quote(item.ProductAmount, item.PriceAgreement.Price!.Value).ToDto())])
            : (OrderDetails?)null);

    private AllOrderDetails? DetailsOf(OrderId id, SalesChannel salesChannel) =>
        orders.DetailsOf(id) is { } details && details.SalesChannel == salesChannel ? details : null;
}
