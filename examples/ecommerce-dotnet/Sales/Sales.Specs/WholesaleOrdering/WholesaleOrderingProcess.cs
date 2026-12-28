using MyCompany.ECommerce.Sales.Clients;
using MyCompany.ECommerce.Sales.Commons;
using MyCompany.ECommerce.Sales.Products;
using MyCompany.ECommerce.Sales.WholesaleOrdering;
using NoesisVision.BddToolkit;
using NoesisVision.TechToolkit;
using Xunit;
using static MyCompany.ECommerce.Sales.Specs.Actors;
using static MyCompany.ECommerce.Sales.Specs.Support.Sample;

namespace MyCompany.ECommerce.Sales.Specs.WholesaleOrdering;

/// <summary>
/// A manual process, run at more than one level.
/// <para>
/// Every step, Given and Then included, is an actor running a behavior, or a condition on an
/// output of an earlier step. So a scenario never reaches into the application, and a driver
/// alone decides what "run this behavior" means: a call of a use case from the DI container,
/// or an HTTP request to the running application. Each level is a class that gives the driver
/// of its class fixture, so each scenario is a separate test at each level. The actors are the
/// shared ones of <see cref="Actors"/>.
/// </para>
/// </summary>
public abstract class WholesaleOrderingProcess(Driver driver)
{
    private static readonly ManualProcess WholesaleOrdering = Bdd.ManualProcess();

    private static readonly ClientId TheClient = ClientId.New();

    [Fact]
    public Task ClientPlacesAnOrderAfterConfirmingTheOffer() => Bdd.Scenario()
        .ManualProcess(WholesaleOrdering).Via(driver, TestContext.Current.CancellationToken)
        .Given("the sales representative created an order for a client",
            SalesRepresentative, WholesaleOrderingServiceBehaviors.CreateWholesaleOrder,
            new CreateOrder(ClientId.New()), out var order)
        .And("added ten boxes of paper to it",
            SalesRepresentative, WholesaleOrderingServiceBehaviors.AddProductToWholesaleOrder,
            new AddToOrder(order.OrderId, Paper, 10, AmountUnit.Box))
        .When("the client asks for an offer",
            Client, WholesaleOrderingServiceBehaviors.CalculateOffer, new GetOffer(order.OrderId, Currency.PLN), out var offer)
        .Then("the offer is 1000 PLN for ten boxes of paper",
            offer.Quotes is [{ Amount: 10, Unit: AmountUnit.Box, Price: { Value: 1000, Currency: Currency.PLN } }])
        .When("the client confirms the offer",
            Client, WholesaleOrderingServiceBehaviors.ConfirmOffer,
            new ConfirmOffer(order.OrderId, Currency.PLN, offer.Quotes), out var confirmed)
        .Then("the confirmed prices are the offered ones", confirmed.Quotes.SequenceEqual(offer.Quotes))
        .When("the client places the order",
            Client, WholesaleOrderingServiceBehaviors.PlaceWholesaleOrder, new PlaceOrder(order.OrderId), out var orderPlaced)
        .Then("the order is placed today", orderPlaced.OrderId == order.OrderId && orderPlaced.PlacedOn == Today)
        .When("the sales representative looks at the order",
            SalesRepresentative, WholesaleOrderingServiceBehaviors.GetWholesaleOrder,
            new GetOrder(order.OrderId), out var placedOrder)
        .Then("the order is placed, with ten boxes of paper agreed at 1000 PLN",
            placedOrder is
            {
                IsPlaced: true,
                Items: [{ Amount: 10, Unit: AmountUnit.Box, AgreedPrice: { Value: 1000, Currency: Currency.PLN } }]
            });

    [Fact]
    public Task OrderCanNotBePlacedBeforeTheOfferIsConfirmed() => Bdd.Scenario()
        .ManualProcess(WholesaleOrdering).Via(driver, TestContext.Current.CancellationToken)
        .Given("the sales representative created an order for a client",
            SalesRepresentative, WholesaleOrderingServiceBehaviors.CreateWholesaleOrder,
            new CreateOrder(ClientId.New()), out var order)
        .And("added ten boxes of paper to it",
            SalesRepresentative, WholesaleOrderingServiceBehaviors.AddProductToWholesaleOrder,
            new AddToOrder(order.OrderId, Paper, 10, AmountUnit.Box))
        .When("the client places the order",
            Client, WholesaleOrderingServiceBehaviors.PlaceWholesaleOrder, new PlaceOrder(order.OrderId))
        .ThenThrows<DomainError>("placing the order is refused")
        .Then("the client can still ask for an offer",
            Client, WholesaleOrderingServiceBehaviors.CalculateOffer, new GetOffer(order.OrderId, Currency.PLN), out var offer)
        .And("the offer is for ten boxes of paper", offer.Quotes is [{ Amount: 10, Unit: AmountUnit.Box }]);

    [Fact]
    public Task ClientAndSalesRepresentativeAskForQuickQuotesBeforeAndDuringAnOrder() => Bdd.Scenario()
        .ManualProcess(WholesaleOrdering).Via(driver, TestContext.Current.CancellationToken)
        .When("the client asks for a quick quote for ten boxes of paper, before any order",
            Client, WholesaleOrderingServiceBehaviors.CalculateQuickQuote,
            new GetQuickQuote(TheClient, Paper, 10, AmountUnit.Box, Currency.PLN),
            out var quoteForTheClient)
        .Then("the quick quote is 1000 PLN", quoteForTheClient.Quote is { Price: { Value: 1000, Currency: Currency.PLN } })
        .When("the sales representative creates an order for the client",
            SalesRepresentative, WholesaleOrderingServiceBehaviors.CreateWholesaleOrder,
            new CreateOrder(TheClient), out var order)
        .And("adds ten boxes of paper to it",
            SalesRepresentative, WholesaleOrderingServiceBehaviors.AddProductToWholesaleOrder,
            new AddToOrder(order.OrderId, Paper, 10, AmountUnit.Box))
        .And("asks for a quick quote for five boxes of pens",
            SalesRepresentative, WholesaleOrderingServiceBehaviors.CalculateQuickQuote,
            new GetQuickQuote(TheClient, Pens, 5, AmountUnit.Box, Currency.PLN),
            out var quoteForTheRepresentative)
        .Then("the quick quote is 500 PLN", quoteForTheRepresentative.Quote is { Price: { Value: 500, Currency: Currency.PLN } });
}
