using MyCompany.ECommerce.Sales.Clients;
using MyCompany.ECommerce.Sales.Commons;
using MyCompany.ECommerce.Sales.OnlineOrdering;
using MyCompany.ECommerce.Sales.Pricing;
using static MyCompany.ECommerce.Sales.Specs.Actors;
using static MyCompany.ECommerce.Sales.Specs.Support.Sample;

namespace MyCompany.ECommerce.Sales.Specs.OnlineOrdering;

public abstract class OnlineOrderingProcess(Driver driver)
{
    private static readonly ManualProcess OnlineOrdering = Bdd.ManualProcess();

    [Fact]
    public Task ClientPlacesAnOrderForThePricedCart() => Bdd.Scenario()
        .ManualProcess(OnlineOrdering).Via(driver, TestContext.Current.CancellationToken)
        .Given("the client priced a cart with two units of paper",
            Client, OnlineOrderingServiceBehaviors.PriceCart,
            new GetCartPrices(ClientId.New(), Currency.PLN, [new CartItemDto(Paper, 2)]),
            out var cart)
        .When("the client places an order for the cart",
            Client, OnlineOrderingServiceBehaviors.PlaceOnlineOrder,
            new PlaceOrder(cart.ClientId, cart.Currency, cart.Quotes, Invoicing),
            out var orderPlaced)
        .Then("the order of the client is placed today",
            orderPlaced.ClientId == cart.ClientId && orderPlaced.PlacedOn == Today)
        .When("the client looks at the order",
            Client, OnlineOrderingServiceBehaviors.GetOnlineOrder, new GetOrder(orderPlaced.OrderId), out var order)
        .Then("the order is the client's, at the prices of the cart",
            order.ClientId == cart.ClientId && order.Quotes.SequenceEqual(cart.Quotes));

    [Fact]
    public Task OrderForOtherPricesThanTheCurrentOnesIsRefused() => Bdd.Scenario()
        .ManualProcess(OnlineOrdering).Via(driver, TestContext.Current.CancellationToken)
        .Given("the client priced a cart with two units of paper",
            Client, OnlineOrderingServiceBehaviors.PriceCart,
            new GetCartPrices(ClientId.New(), Currency.PLN, [new CartItemDto(Paper, 2)]),
            out var cart)
        .When("the client places an order for the cart at a lower price",
            Client, OnlineOrderingServiceBehaviors.PlaceOnlineOrder,
            new PlaceOrder(
                cart.ClientId,
                cart.Currency,
                [.. cart.Quotes.Select(quote => quote with { Price = quote.Price - Pln(1) })],
                Invoicing))
        .ThenThrows<OfferOutdated>("placing the order is refused");
}
