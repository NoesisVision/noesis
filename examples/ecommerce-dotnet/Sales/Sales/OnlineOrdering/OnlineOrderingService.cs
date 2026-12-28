using MyCompany.ECommerce.Sales.Orders;
using MyCompany.ECommerce.Sales.Pricing;
using MyCompany.ECommerce.Sales.SalesChannels;
using MyCompany.ECommerce.Sales.Time;
using NoesisVision.Annotations.Logical;
using NoesisVision.TechToolkit;
using NoesisVision.TechToolkit.Application;

namespace MyCompany.ECommerce.Sales.OnlineOrdering;

/// <summary>
/// The use cases of online ordering. Each behavior is a static method that takes the dependencies of
/// the behavior and returns its <see cref="UseCase{TInput,TOutput}"/>. The DI container registers
/// every behavior on its own, so an endpoint that asks for one behavior creates only the
/// dependencies of that behavior.
/// </summary>
[Layer("Application")]
[ApplicationService]
public static class OnlineOrderingService
{
    [Behavior("Price cart")]
    public static UseCase<PriceCart, CartPriced> PriceCart(CalculatePrices calculatePrices, Clock clock) => async command =>
    {
        var productAmounts = command.CartItems.Select(cartItem => cartItem.ToDomainModel());
        var offer = await calculatePrices.For(command.ClientId, SalesChannel.OnlineSale, productAmounts, command.Currency);
        return new CartPriced(
            clock.Now(),
            command.ClientId,
            offer.Currency,
            [.. offer.Quotes.Select(quote => quote.ToDto())]);
    };

    [Behavior("Place online order")]
    public static UseCase<PlaceOrder, OrderPlaced> PlaceOnlineOrder(
        CalculatePrices calculatePrices,
        Order.Repository orders,
        Order.Factory orderFactory,
        OrderEventsOutbox eventsOutbox,
        Clock clock) => async command =>
    {
        var offer = Offer.FromQuotes(command.Currency, command.Quotes.Select(quote => quote.ToDomainModel()));
        var currentOffer = await calculatePrices.For(
            command.ClientId,
            SalesChannel.OnlineSale,
            offer.ProductAmounts,
            offer.Currency);
        if (offer != currentOffer)
            throw new DomainError("The offer is not at the current prices.");

        var now = clock.Now();
        var order = orderFactory.ImmediatelyPlacedBasedOn(offer, now);
        var orderHeader = OrderHeader.New(order.Id, command.ClientId, SalesChannel.OnlineSale, command.InvoicingDetails);
        await orders.Save(order);
        await orders.Save(orderHeader);
        var orderPlaced = new OrderPlaced(order.Id, command.ClientId, now);
        eventsOutbox.Add(orderPlaced);
        return orderPlaced;
    };

    [Behavior("Get online order")]
    public static UseCase<GetOrder, OrderDetails> GetOnlineOrder(OrderDetailsFinder orderDetails) => async query =>
        await orderDetails.Find(query.OrderId) ?? throw new NotFoundException("Order", query.OrderId.Value);
}
