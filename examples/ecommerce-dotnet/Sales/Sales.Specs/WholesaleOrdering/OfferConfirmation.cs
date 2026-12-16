using MyCompany.ECommerce.Sales.Clients;
using MyCompany.ECommerce.Sales.Commons;
using MyCompany.ECommerce.Sales.Specs.Support;
using MyCompany.ECommerce.Sales.WholesaleOrdering;
using NoesisVision.BddToolkit;
using NoesisVision.TechToolkit;
using Xunit;
using static MyCompany.ECommerce.Sales.Specs.Support.Sample;

namespace MyCompany.ECommerce.Sales.Specs.WholesaleOrdering;

public sealed class OfferConfirmation(SalesAtApplicationServiceLevel sales) : IClassFixture<SalesAtApplicationServiceLevel>
{
    private static readonly Rule<ConfirmOffer, OfferConfirmed> OfferIsConfirmedOnlyAtCurrentPrices =
        Bdd.Rule(RuleKind.Validation).For(WholesaleOrderingServiceBehaviors.ConfirmOffer);

    private static readonly Rule<ConfirmOffer, OfferConfirmed> OfferIsConfirmedInTheCurrencyTheClientChose =
        Bdd.Rule(RuleKind.StateChange).For(WholesaleOrderingServiceBehaviors.ConfirmOffer);

    [Fact]
    public Task OfferAtCurrentPricesIsConfirmed() => Bdd.Scenario()
        .Rule(OfferIsConfirmedOnlyAtCurrentPrices).Via(sales.Driver, TestContext.Current.CancellationToken)
        .Given("an order of a client", WholesaleOrderingServiceBehaviors.CreateWholesaleOrder, new CreateOrder(ClientId.New()), out var order)
        .And("ten boxes of paper in it",
            WholesaleOrderingServiceBehaviors.AddProductToWholesaleOrder, new AddToOrder(order.OrderId, Paper.Value, 10, "Box"))
        .And("an offer for the order", WholesaleOrderingServiceBehaviors.CalculateOffer, new GetOffer(order.OrderId, "PLN"), out var offer)
        .When("the client confirms the offer", new ConfirmOffer(order.OrderId, "PLN", offer.Quotes))
        .Then("the order can be placed",
            WholesaleOrderingServiceBehaviors.PlaceWholesaleOrder, new PlaceOrder(order.OrderId));

    [Theory]
    [InlineData("lower", -1)]
    [InlineData("higher", 1)]
    public Task OfferAtOtherPricesIsRefused(string direction, int difference) => Bdd.Scenario()
        .Rule(OfferIsConfirmedOnlyAtCurrentPrices).Via(sales.Driver, TestContext.Current.CancellationToken)
        .Given("an order of a client", WholesaleOrderingServiceBehaviors.CreateWholesaleOrder, new CreateOrder(ClientId.New()), out var order)
        .And("ten boxes of paper in it",
            WholesaleOrderingServiceBehaviors.AddProductToWholesaleOrder, new AddToOrder(order.OrderId, Paper.Value, 10, "Box"))
        .And("an offer for the order", WholesaleOrderingServiceBehaviors.CalculateOffer, new GetOffer(order.OrderId, "PLN"), out var offer)
        .When($"the client confirms the offer with a price 1 PLN {direction} than the current one",
            new ConfirmOffer(order.OrderId, "PLN", [.. offer.Quotes.Select(quote => quote with { Price = quote.Price + difference })]))
        .ThenThrows<DomainError>("the confirmation is refused");

    [Fact]
    public Task OfferInEurosIsConfirmedInEuros() => Bdd.Scenario()
        .Rule(OfferIsConfirmedInTheCurrencyTheClientChose).Via(sales.Driver, TestContext.Current.CancellationToken)
        .Given("1 EUR costs 4 PLN", ExchangeRateBehaviors.ExchangeRateIs, Currency.EUR, 4m)
        .And("an order of a client", WholesaleOrderingServiceBehaviors.CreateWholesaleOrder, new CreateOrder(ClientId.New()), out var order)
        .And("ten boxes of paper in it",
            WholesaleOrderingServiceBehaviors.AddProductToWholesaleOrder, new AddToOrder(order.OrderId, Paper.Value, 10, "Box"))
        .And("an offer in euros for the order",
            WholesaleOrderingServiceBehaviors.CalculateOffer, new GetOffer(order.OrderId, "EUR"), out var offer)
        .When("the client confirms the offer", new ConfirmOffer(order.OrderId, "EUR", offer.Quotes), out var confirmed)
        .Then("the paper is confirmed at 250 EUR", confirmed.Quotes is [{ Price: 250, CurrencyCode: "EUR" }])
        .And("the order can be placed", WholesaleOrderingServiceBehaviors.PlaceWholesaleOrder, new PlaceOrder(order.OrderId));
}
