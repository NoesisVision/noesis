using BddToolkit;
using MyCompany.ECommerce.Sales.Clients;
using MyCompany.ECommerce.Sales.OnlineOrdering;
using MyCompany.ECommerce.Sales.Orders;
using MyCompany.ECommerce.Sales.Specs.Support;
using MyCompany.ECommerce.TechnicalStuff.Domain;
using Xunit;
using static MyCompany.ECommerce.Sales.Specs.Actors;
using static MyCompany.ECommerce.Sales.Specs.Support.Sample;

namespace MyCompany.ECommerce.Sales.Specs.Variants;

/// <summary>
/// A second manual process, with the same client as the wholesale one: actors come from
/// <see cref="Actors"/>, not from the spec class of one process.
/// </summary>
public abstract class V10_OnlineProcess(Level level) : IDisposable
{
    private static readonly ManualProcess OnlineOrdering = Bdd.ManualProcess();

    private static readonly InvoicingDetails Invoicing = new("PL1234567890", "Paper Lovers Ltd.");

    private readonly SalesTestHost _sales = SalesTestHost.Start();

    private Driver Driver => field ??= _sales.DriverAt(level);

    [Fact]
    public Task ClientPlacesAnOrderForThePricedCart() => Bdd.Scenario()
        .ManualProcess(OnlineOrdering).Via(Driver)
        .Given("the client priced a cart with two units of paper",
            Client, Online.PriceCart, new PriceCart(ClientId.New().Value, "PLN", [new CartItemDto(Paper.Value, 2)]),
            out var cart)
        .When("the client places an order for the cart",
            Client, Online.PlaceOnlineOrder, new PlaceOrder(cart.ClientId, cart.Currency, cart.Quotes, Invoicing),
            out var orderPlaced)
        .Then("the order of the client is placed today",
            orderPlaced.ClientId == cart.ClientId && orderPlaced.PlacedOn == Today);

    [Fact]
    public Task OrderForOtherPricesThanTheCurrentOnesIsRefused() => Bdd.Scenario()
        .ManualProcess(OnlineOrdering).Via(Driver)
        .Given("the client priced a cart with two units of paper",
            Client, Online.PriceCart, new PriceCart(ClientId.New().Value, "PLN", [new CartItemDto(Paper.Value, 2)]),
            out var cart)
        .When("the client places an order for the cart at a lower price",
            Client, Online.PlaceOnlineOrder, new PlaceOrder(cart.ClientId, cart.Currency,
                [.. cart.Quotes.Select(quote => quote with { Price = quote.Price - 1 })], Invoicing))
        .ThenThrows<DomainError>("placing the order is refused");

    public void Dispose() => _sales.Dispose();
}

public sealed class V10_OnlineProcess_AtHandlerLevel() : V10_OnlineProcess(Level.Handler);

public sealed class V10_OnlineProcess_AtApiLevel() : V10_OnlineProcess(Level.Api);
