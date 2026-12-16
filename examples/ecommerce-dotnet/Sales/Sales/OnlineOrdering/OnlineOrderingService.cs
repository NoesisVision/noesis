using MyCompany.ECommerce.Sales.Clients;
using MyCompany.ECommerce.Sales.Commons;
using MyCompany.ECommerce.Sales.Orders;
using MyCompany.ECommerce.Sales.Pricing;
using MyCompany.ECommerce.Sales.SalesChannels;
using MyCompany.ECommerce.Sales.Time;
using MyCompany.ECommerce.TechnicalStuff;
using NoesisVision.TechToolkit;
using MyCompany.ECommerce.TechnicalStuff.Domain;
using NoesisVision.Annotations.Logical;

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
    public static UseCase<PriceCart, CartPriced> PriceCart(CalculatePrices calculatePrices) => async command =>
    {
        var clientId = new ClientId(command.ClientId);
        var currency = command.Currency.ToDomainModel<Currency>();
        var productAmounts = command.CartItems.Select(cartItem => cartItem.ToDomainModel());
        var offer = await calculatePrices.For(clientId, SalesChannel.OnlineSale, productAmounts, currency);
        return new CartPriced(
            DateTime.UtcNow,
            clientId.Value,
            offer.Currency.ToString(),
            [.. offer.Quotes.Select(quote => quote.ToDto())]);
    };

    [Behavior("Place online order")]
    public static UseCase<PlaceOrder, OrderPlaced> PlaceOnlineOrder(
        CalculatePrices calculatePrices,
        Order.Repository repository,
        Order.Factory factory,
        OrderEventsOutbox eventsOutbox,
        Clock clock) => async command =>
    {
        var clientId = new ClientId(command.ClientId);
        var offer = Offer.FromQuotes(command.CurrencyCode.ToDomainModel<Currency>(),
            command.Quotes.Select(quote => quote.ToDomainModel()));
        var currentOffer = await calculatePrices.For(clientId,
            SalesChannel.OnlineSale,
            offer.ProductAmounts,
            offer.Currency);
        if (!offer.Equals(currentOffer)) throw new DomainError();
        var order = factory.ImmediatelyPlacedBasedOn(offer);
        var orderHeader = new OrderHeader(order.Id, clientId, command.InvoicingDetails, notes: []);
        await repository.Save(order);
        await repository.Save(orderHeader);
        var orderPlaced = new OrderPlaced(order.Id.Value, clientId.Value, clock.Now());
        eventsOutbox.Add(orderPlaced);
        return orderPlaced;
    };
}
