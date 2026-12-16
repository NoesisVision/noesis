using MyCompany.ECommerce.Sales.Clients;
using MyCompany.ECommerce.Sales.Commons;
using MyCompany.ECommerce.Sales.ExchangeRates;
using MyCompany.ECommerce.Sales.Orders;
using MyCompany.ECommerce.Sales.Orders.PriceChanges;
using MyCompany.ECommerce.Sales.Pricing;
using MyCompany.ECommerce.Sales.Products;
using MyCompany.ECommerce.Sales.SalesChannels;
using MyCompany.ECommerce.Sales.Time;
using NoesisVision.Annotations.Logical;
using NoesisVision.TechToolkit;
using NoesisVision.TechToolkit.Application;

namespace MyCompany.ECommerce.Sales.WholesaleOrdering;

/// <summary>
/// The use cases of wholesale ordering. Each behavior is a static method that takes the dependencies of
/// the behavior and returns its <see cref="UseCase{TInput,TOutput}"/>. The DI container registers
/// every behavior on its own, so an endpoint that asks for one behavior creates only the
/// dependencies of that behavior.
/// </summary>
[Layer("Application")]
[ApplicationService]
public static class WholesaleOrderingService
{
    private static readonly TimeSpan OfferExpirationTime = TimeSpan.FromHours(24);

    [Behavior("Create wholesale order")]
    public static UseCase<CreateOrder, OrderCreated> CreateWholesaleOrder(
        Order.Repository orders,
        OrderEventsOutbox eventsOutbox,
        Order.Factory orderFactory) => async command =>
    {
        var clientId = command.ClientId;
        var order = await orderFactory.NewWithMaxTotalCostFor(clientId);
        var orderHeader = new OrderHeader(order.Id, clientId, invoicingDetails: null, notes: []);
        await orders.Save(order);
        await orders.Save(orderHeader);
        var orderCreated = new OrderCreated(order.Id.Value, clientId.Value, SalesChannel.Wholesale.ToString());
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
        var orderId = new OrderId(command.OrderId);
        var productAmount = ProductAmount.Of(
            new ProductId(command.ProductId),
            command.Amount,
            command.UnitCode.ToDomainModel<AmountUnit>());
        var order = await orders.GetBy(orderId);
        var clientId = await ClientOf(orderId, orders);
        var currency = order.CurrencyOfAgreedPrices;
        var currentPrices = await calculatePrices.For(clientId,
            SalesChannel.Wholesale,
            order.ProductAmounts.Append(productAmount),
            currency);
        var exchangeRate = await exchangeRates.GetFor(currency);
        order.Add(productAmount, currentPrices, exchangeRate);
        await orders.Save(order);
        var addedToOrder = new AddedToOrder(
            orderId.Value,
            productAmount.ProductId.Value,
            productAmount.Amount.Value,
            productAmount.Amount.Unit.ToString());
        eventsOutbox.Add(addedToOrder);
        return addedToOrder;
    };

    [Behavior("Calculate offer")]
    public static UseCase<GetOffer, OfferCalculated> CalculateOffer(
        Order.Repository orders,
        CalculatePrices calculatePrices) => async query =>
    {
        var orderId = new OrderId(query.OrderId);
        var currency = query.CurrencyCode.ToDomainModel<Currency>();
        var order = await orders.GetBy(orderId);
        var clientId = await ClientOf(orderId, orders);
        var offer = await calculatePrices.For(clientId, SalesChannel.Wholesale, order.ProductAmounts, currency);
        return new OfferCalculated(orderId.Value, [.. offer.Quotes.Select(quote => quote.ToDto())]);
    };

    [Behavior("Calculate quick quote")]
    public static UseCase<GetQuickQuote, QuickQuoteCalculated> CalculateQuickQuote(
        CalculatePrices calculatePrices) => async query =>
    {
        var clientId = new ClientId(query.ClientId);
        var productAmount = ProductAmount.Of(
            new ProductId(query.ProductId),
            query.Amount,
            query.UnitCode.ToDomainModel<AmountUnit>());
        var currency = query.CurrencyCode.ToDomainModel<Currency>();
        var quote = await calculatePrices.For(clientId, SalesChannel.Wholesale, productAmount, currency);
        return new QuickQuoteCalculated(clientId.Value, quote.ToDto());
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
        var orderId = new OrderId(command.OrderId);
        var offer = Offer.FromQuotes(command.CurrencyCode.ToDomainModel<Currency>(),
            command.Quotes.Select(quote => quote.ToDomainModel()));
        var order = await orders.GetBy(orderId);
        var clientId = await ClientOf(orderId, orders);
        var currentOffer = await calculatePrices.For(clientId,
            SalesChannel.Wholesale,
            offer.ProductAmounts,
            offer.Currency);
        if (!offer.Equals(currentOffer))
            throw new DomainError();
        var priceChangesPolicy = await priceChangesPolicies.ChooseFor(clientId);
        var exchangeRate = await exchangeRates.GetFor(offer.Currency);
        var now = clock.Now();
        order.ConfirmPrices(offer, exchangeRate, priceChangesPolicy, now, now + OfferExpirationTime);
        await orders.Save(order);
        var offerConfirmed = new OfferConfirmed(orderId.Value, [.. offer.Quotes.Select(quote => quote.ToDto())]);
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
        var orderId = new OrderId(command.OrderId);
        var order = await orders.GetBy(orderId);
        var wasPlacedBefore = order.IsPlaced;
        var exchangeRate = await exchangeRates.GetFor(order.CurrencyOfAgreedPrices);
        order.Place(clock.Now(), exchangeRate);
        await orders.Save(order);
        var clientId = await ClientOf(order.Id, orders);
        var orderPlaced = new OrderPlaced(order.Id.Value, clientId.Value, order.PlacedOn!.Value);
        if (!wasPlacedBefore)
            eventsOutbox.Add(orderPlaced);
        return orderPlaced;
    };

    private static async Task<ClientId> ClientOf(OrderId orderId, Order.Repository orders)
    {
        var orderHeader = await orders.GetHeaderBy(orderId);
        return orderHeader.ClientId;
    }
}
