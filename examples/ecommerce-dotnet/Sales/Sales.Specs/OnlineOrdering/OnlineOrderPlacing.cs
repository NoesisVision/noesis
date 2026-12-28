using MyCompany.ECommerce.Sales.Clients;
using MyCompany.ECommerce.Sales.Commons;
using MyCompany.ECommerce.Sales.OnlineOrdering;
using MyCompany.ECommerce.Sales.Specs.Support;
using NoesisVision.BddToolkit;
using NoesisVision.TechToolkit;
using Xunit;
using static MyCompany.ECommerce.Sales.Specs.Support.Sample;

namespace MyCompany.ECommerce.Sales.Specs.OnlineOrdering;

public sealed class OnlineOrderPlacing(SalesAtApplicationServiceLevel sales) : IClassFixture<SalesAtApplicationServiceLevel>
{
    private static readonly Rule<PlaceOrder, OrderPlaced> OnlineOrderIsPlacedOnlyAtCurrentPrices =
        Bdd.Rule(RuleKind.Validation).For(OnlineOrderingServiceBehaviors.PlaceOnlineOrder);

    [Fact]
    public Task OrderAtCurrentPricesIsPlacedAtOnce() => Bdd.Scenario()
        .Rule(OnlineOrderIsPlacedOnlyAtCurrentPrices).Via(sales.Driver, TestContext.Current.CancellationToken)
        .Given("a cart with two units of paper, priced for a client",
            OnlineOrderingServiceBehaviors.PriceCart, new PriceCart(ClientId.New(), Currency.PLN, [new CartItemDto(Paper, 2)]),
            out var cart)
        .When("the client places an order for the cart at the prices of the cart",
            new PlaceOrder(cart.ClientId, cart.Currency, cart.Quotes, Invoicing), out var orderPlaced)
        .Then("the order is placed today", orderPlaced.ClientId == cart.ClientId && orderPlaced.PlacedOn == Today);

    [Theory]
    [InlineData("lower", -1)]
    [InlineData("higher", 1)]
    public Task OrderAtOtherPricesIsRefused(string direction, int difference) => Bdd.Scenario()
        .Rule(OnlineOrderIsPlacedOnlyAtCurrentPrices).Via(sales.Driver, TestContext.Current.CancellationToken)
        .Given("a cart with two units of paper, priced for a client",
            OnlineOrderingServiceBehaviors.PriceCart, new PriceCart(ClientId.New(), Currency.PLN, [new CartItemDto(Paper, 2)]),
            out var cart)
        .When($"the client places an order for the cart with a price 1 PLN {direction} than the current one",
            new PlaceOrder(
                cart.ClientId,
                cart.Currency,
                [.. cart.Quotes.Select(quote => quote with { Price = quote.Price + Pln(difference) })],
                Invoicing))
        .ThenThrows<DomainError>("placing the order is refused");
}
