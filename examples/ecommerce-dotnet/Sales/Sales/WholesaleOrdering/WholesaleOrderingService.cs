using MyCompany.ECommerce.Sales.Clients;
using MyCompany.ECommerce.Sales.ExchangeRates;
using MyCompany.ECommerce.Sales.Orders;
using MyCompany.ECommerce.Sales.Orders.PriceChanges;
using MyCompany.ECommerce.Sales.Pricing;
using MyCompany.ECommerce.Sales.Products;
using MyCompany.ECommerce.Sales.SalesChannels;
using MyCompany.ECommerce.Sales.Time;
using NodaTime;

namespace MyCompany.ECommerce.Sales.WholesaleOrdering;

/// <summary>
/// The use cases of wholesale ordering. Each behavior is a static method that takes the dependencies of
/// the behavior and returns its <see cref="UseCase{TInput,TOutput}"/>. The DI container registers
/// every behavior on its own, so an endpoint that asks for one behavior creates only the
/// dependencies of that behavior.
/// </summary>
[Layer("Application")]
[ApplicationService]
internal static class WholesaleOrderingService
{
    private static readonly Duration OfferExpirationTime = Duration.FromHours(24);

    [Behavior("Create wholesale order")]
    public static UseCase<CreateOrder, OrderCreated> CreateWholesaleOrder(
        Order.Repository orders,
        OrderEventsOutbox eventsOutbox,
        Order.Factory orderFactory) => async command =>
    {
        var order = await orderFactory.NewWithMaxTotalCostFor(command.ClientId);
        var orderHeader = OrderHeader.New(order.Id, command.ClientId, SalesChannel.Wholesale, invoicingDetails: null);
        await orders.Save(order);
        await orders.Save(orderHeader);
        var orderCreated = new OrderCreated(order.Id, command.ClientId, SalesChannel.Wholesale);
        eventsOutbox.Add(orderCreated);
        return orderCreated;
    };

    [Behavior("Add product to wholesale order")]
    public static UseCase<AddToOrder, AddedToOrder> AddProductToWholesaleOrder(
        Order.Repository orders,
        CalculatePrices calculatePrices,
        ExchangeRateProvider exchangeRates,
        OrderEventsOutbox eventsOutbox) => async command =>
    {
        var productAmount = ProductAmount.Of(command.ProductId, command.Amount, command.Unit);
        var clientId = await GetClientOfWholesaleOrder(command.OrderId, orders);
        var order = await orders.GetBy(command.OrderId);
        await order.Add(productAmount, clientId, SalesChannel.Wholesale, calculatePrices, exchangeRates);
        await orders.Save(order);
        var addedToOrder = new AddedToOrder(
            command.OrderId,
            productAmount.ProductId,
            productAmount.Amount.Value,
            productAmount.Amount.Unit);
        eventsOutbox.Add(addedToOrder);
        return addedToOrder;
    };

    [Behavior("Calculate offer")]
    public static UseCase<GetOffer, OfferCalculated> CalculateOffer(
        Order.Repository orders,
        CalculatePrices calculatePrices) => async query =>
    {
        var clientId = await GetClientOfWholesaleOrder(query.OrderId, orders);
        var order = await orders.GetBy(query.OrderId);
        var offer = await order.CalculateOffer(clientId, SalesChannel.Wholesale, query.Currency, calculatePrices);
        return new OfferCalculated(query.OrderId, [.. offer.Quotes.Select(quote => quote.ToDto())]);
    };

    [Behavior("Get wholesale order")]
    public static UseCase<GetOrder, OrderDetails> GetWholesaleOrder(OrderDetailsFinder orderDetails) => async query =>
    {
        var details = await orderDetails.Find(query.OrderId) ?? throw new NotFoundException("Order", query.OrderId.Value);
        return details.ToDto();
    };

    [Behavior("Calculate quick quote")]
    public static UseCase<GetQuickQuote, QuickQuoteCalculated> CalculateQuickQuote(
        CalculatePrices calculatePrices) => async query =>
    {
        var productAmount = ProductAmount.Of(query.ProductId, query.Amount, query.Unit);
        var quote = await calculatePrices.For(query.ClientId, SalesChannel.Wholesale, productAmount, query.Currency);
        return new QuickQuoteCalculated(query.ClientId, quote.ToDto());
    };

    [Behavior("Confirm offer")]
    public static UseCase<ConfirmOffer, OfferConfirmed> ConfirmOffer(
        Order.Repository orders,
        CalculatePrices calculatePrices,
        PriceChangesPolicies priceChangesPolicies,
        ExchangeRateProvider exchangeRates,
        OrderEventsOutbox eventsOutbox,
        Clock clock) => async command =>
    {
        var offer = Offer.FromQuotes(command.Currency, command.Quotes.Select(quote => quote.ToDomainModel()));
        var clientId = await GetClientOfWholesaleOrder(command.OrderId, orders);
        var order = await orders.GetBy(command.OrderId);
        var currentOffer = await calculatePrices.For(
            clientId,
            SalesChannel.Wholesale,
            offer.ProductAmounts,
            offer.Currency);
        if (offer != currentOffer)
            throw new OfferOutdated();

        var priceChangesPolicy = await priceChangesPolicies.ChooseFor(clientId);
        var exchangeRate = await exchangeRates.GetFor(offer.Currency);
        var now = clock.Now();
        order.ConfirmPrices(
            offer,
            exchangeRate,
            priceChangesPolicy,
            now: now,
            agreementExpiresOn: now + OfferExpirationTime);
        await orders.Save(order);
        var offerConfirmed = new OfferConfirmed(command.OrderId, [.. offer.Quotes.Select(quote => quote.ToDto())]);
        eventsOutbox.Add(offerConfirmed);
        return offerConfirmed;
    };

    [Behavior("Place wholesale order")]
    public static UseCase<PlaceOrder, OrderPlaced> PlaceWholesaleOrder(
        Order.Repository orders,
        ExchangeRateProvider exchangeRates,
        Clock clock,
        OrderEventsOutbox eventsOutbox) => async command =>
    {
        var clientId = await GetClientOfWholesaleOrder(command.OrderId, orders);
        var order = await orders.GetBy(command.OrderId);
        var stateChanges = await order.Place(clock.Now(), exchangeRates);
        await orders.Save(order);
        var placedOn = order.PlacedOn ?? throw new DesignError("A placed order has the time of its placing.");
        var orderPlaced = new OrderPlaced(order.Id, clientId, placedOn);
        if (stateChanges.Any(stateChange => stateChange is Order.Placed))
            eventsOutbox.Add(orderPlaced);
        return orderPlaced;
    };

    private static async Task<ClientId> GetClientOfWholesaleOrder(OrderId orderId, Order.Repository orders)
    {
        var orderHeader = await orders.GetHeaderBy(orderId, SalesChannel.Wholesale);
        return orderHeader.ClientId;
    }
}
