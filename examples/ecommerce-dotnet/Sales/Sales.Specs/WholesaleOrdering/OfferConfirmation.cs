using MyCompany.ECommerce.Sales.Clients;
using MyCompany.ECommerce.Sales.Commons;
using MyCompany.ECommerce.Sales.Orders;
using MyCompany.ECommerce.Sales.Pricing;
using MyCompany.ECommerce.Sales.Products;
using MyCompany.ECommerce.Sales.Specs.Support;
using MyCompany.ECommerce.Sales.WholesaleOrdering;
using static MyCompany.ECommerce.Sales.Specs.Support.Sample;

namespace MyCompany.ECommerce.Sales.Specs.WholesaleOrdering;

public sealed class OfferConfirmation(SalesAtApplicationServiceLevel sales) : IClassFixture<SalesAtApplicationServiceLevel>
{
    private static readonly Rule<GetOffer, OfferDetails> OfferIsForTheProductsOfTheOrder =
        Bdd.Rule(RuleKind.Validation).For(WholesaleOrderingServiceBehaviors.CalculateOffer);

    private static readonly Rule<ConfirmOffer, OfferConfirmed> OfferIsConfirmedOnlyAtCurrentPrices =
        Bdd.Rule(RuleKind.Validation).For(WholesaleOrderingServiceBehaviors.ConfirmOffer);

    private static readonly Rule<ConfirmOffer, OfferConfirmed> OfferIsConfirmedInTheCurrencyTheClientChose =
        Bdd.Rule(RuleKind.StateChange).For(WholesaleOrderingServiceBehaviors.ConfirmOffer);

    [Fact]
    public Task OfferForAnOrderWithoutProductsIsRefused() => Bdd.Scenario()
        .Rule(OfferIsForTheProductsOfTheOrder).Via(sales.Driver, TestContext.Current.CancellationToken)
        .Given("an order of a client without products",
            WholesaleOrderingServiceBehaviors.CreateWholesaleOrder, new CreateOrder(ClientId.New()), out var order)
        .When("the client asks for an offer", new GetOffer(order.OrderId, Currency.PLN))
        .ThenThrows<OrderWithoutProducts>("the offer is refused");

    [Fact]
    public Task OfferAtCurrentPricesIsConfirmed() => Bdd.Scenario()
        .Rule(OfferIsConfirmedOnlyAtCurrentPrices).Via(sales.Driver, TestContext.Current.CancellationToken)
        .Given("an order of a client",
            WholesaleOrderingServiceBehaviors.CreateWholesaleOrder, new CreateOrder(ClientId.New()), out var order)
        .And("ten boxes of paper in it",
            WholesaleOrderingServiceBehaviors.AddProductToWholesaleOrder,
            new AddToOrder(order.OrderId, Paper, 10, AmountUnit.Box))
        .And("an offer for the order",
            WholesaleOrderingServiceBehaviors.CalculateOffer, new GetOffer(order.OrderId, Currency.PLN), out var offer)
        .When("the client confirms the offer", new ConfirmOffer(order.OrderId, Currency.PLN, offer.Quotes))
        .Then("the order can be placed",
            WholesaleOrderingServiceBehaviors.PlaceWholesaleOrder, new PlaceOrder(order.OrderId));

    [Theory]
    [InlineData("lower", -1)]
    [InlineData("higher", 1)]
    public Task OfferAtOtherPricesIsRefused(string direction, int difference) => Bdd.Scenario()
        .Rule(OfferIsConfirmedOnlyAtCurrentPrices).Via(sales.Driver, TestContext.Current.CancellationToken)
        .Given("an order of a client",
            WholesaleOrderingServiceBehaviors.CreateWholesaleOrder, new CreateOrder(ClientId.New()), out var order)
        .And("ten boxes of paper in it",
            WholesaleOrderingServiceBehaviors.AddProductToWholesaleOrder,
            new AddToOrder(order.OrderId, Paper, 10, AmountUnit.Box))
        .And("an offer for the order",
            WholesaleOrderingServiceBehaviors.CalculateOffer, new GetOffer(order.OrderId, Currency.PLN), out var offer)
        .When($"the client confirms the offer with a price 1 PLN {direction} than the current one",
            new ConfirmOffer(
                order.OrderId,
                Currency.PLN,
                [.. offer.Quotes.Select(quote => quote with { Price = quote.Price + Pln(difference) })]))
        .ThenThrows<OfferOutdated>("the confirmation is refused");

    [Fact]
    public Task OfferWithOneProductInTwoCurrenciesIsRefused() => Bdd.Scenario()
        .Rule(OfferIsConfirmedOnlyAtCurrentPrices).Via(sales.Driver, TestContext.Current.CancellationToken)
        .Given("an order of a client",
            WholesaleOrderingServiceBehaviors.CreateWholesaleOrder, new CreateOrder(ClientId.New()), out var order)
        .And("ten boxes of paper in it",
            WholesaleOrderingServiceBehaviors.AddProductToWholesaleOrder,
            new AddToOrder(order.OrderId, Paper, 10, AmountUnit.Box))
        .When("the client confirms five boxes of paper in zlotys and five in euros",
            new ConfirmOffer(
                order.OrderId,
                Currency.PLN,
                [new QuoteDto(Paper, 5, AmountUnit.Box, Pln(500)), new QuoteDto(Paper, 5, AmountUnit.Box, Eur(125))]))
        .ThenThrows<OfferInMixedCurrencies>("the confirmation is refused");

    [Fact]
    public Task OfferInEurosIsConfirmedInEuros() => Bdd.Scenario()
        .Rule(OfferIsConfirmedInTheCurrencyTheClientChose).Via(sales.Driver, TestContext.Current.CancellationToken)
        .Given("1 EUR costs 4 PLN", ExchangeRateBehaviors.ExchangeRateIs, Currency.EUR, 4m)
        .And("an order of a client",
            WholesaleOrderingServiceBehaviors.CreateWholesaleOrder, new CreateOrder(ClientId.New()), out var order)
        .And("ten boxes of paper in it",
            WholesaleOrderingServiceBehaviors.AddProductToWholesaleOrder,
            new AddToOrder(order.OrderId, Paper, 10, AmountUnit.Box))
        .And("an offer in euros for the order",
            WholesaleOrderingServiceBehaviors.CalculateOffer, new GetOffer(order.OrderId, Currency.EUR), out var offer)
        .When("the client confirms the offer", new ConfirmOffer(order.OrderId, Currency.EUR, offer.Quotes), out var confirmed)
        .Then("the paper is confirmed at 250 EUR", confirmed.Quotes is [{ Price: { Value: 250, Currency: Currency.EUR } }])
        .And("the order can be placed", WholesaleOrderingServiceBehaviors.PlaceWholesaleOrder, new PlaceOrder(order.OrderId));
}
