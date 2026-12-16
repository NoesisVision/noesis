using MyCompany.ECommerce.Sales.Clients;
using MyCompany.ECommerce.Sales.Specs.Support;
using MyCompany.ECommerce.Sales.WholesaleOrdering;
using NoesisVision.BddToolkit;
using NoesisVision.TechToolkit;
using Xunit;
using static MyCompany.ECommerce.Sales.Specs.Support.Sample;

namespace MyCompany.ECommerce.Sales.Specs.WholesaleOrdering;

/// <summary>
/// A rule about a behavior of a building block the application creates: here, a behavior of an
/// application service.
/// <para>
/// The behavior, a <see cref="UseCase{TInput,TOutput}"/>, comes from the DI container of the real
/// application (Via a driver), with only infrastructure faked; the test class shares the
/// application as its class fixture. Given and Then go through behaviors
/// too, with the same driver, so the scenario does not reach into the application and can run at
/// any level. An output leaves a step through "out var" and is a plain value afterwards.
/// </para>
/// </summary>
public sealed class OrderPlacing(SalesAtApplicationServiceLevel sales) : IClassFixture<SalesAtApplicationServiceLevel>
{
    private static readonly Rule<PlaceOrder, OrderPlaced> OrderIsPlacedOnlyWithConfirmedPrices =
        Bdd.Rule(RuleKind.Validation).For(WholesaleOrderingServiceBehaviors.PlaceWholesaleOrder);

    [Fact]
    public Task OrderWithConfirmedPricesIsPlaced() => Bdd.Scenario()
        .Rule(OrderIsPlacedOnlyWithConfirmedPrices).Via(sales.Driver, TestContext.Current.CancellationToken)
        .Given("an order of a client", WholesaleOrderingServiceBehaviors.CreateWholesaleOrder, new CreateOrder(ClientId.New()), out var order)
        .And("ten boxes of paper in it",
            WholesaleOrderingServiceBehaviors.AddProductToWholesaleOrder, new AddToOrder(order.OrderId, Paper.Value, 10, "Box"))
        .And("an offer for the order", WholesaleOrderingServiceBehaviors.CalculateOffer, new GetOffer(order.OrderId, "PLN"), out var offer)
        .And("the offer confirmed by the client",
            WholesaleOrderingServiceBehaviors.ConfirmOffer, new ConfirmOffer(order.OrderId, "PLN", offer.Quotes))
        .When("the client places the order", new PlaceOrder(order.OrderId), out var orderPlaced)
        .Then("the order is placed today", orderPlaced.PlacedOn == Today);

    [Fact]
    public Task OrderWithoutConfirmedPricesIsNotPlaced() => Bdd.Scenario()
        .Rule(OrderIsPlacedOnlyWithConfirmedPrices).Via(sales.Driver, TestContext.Current.CancellationToken)
        .Given("an order of a client", WholesaleOrderingServiceBehaviors.CreateWholesaleOrder, new CreateOrder(ClientId.New()), out var order)
        .And("ten boxes of paper in it",
            WholesaleOrderingServiceBehaviors.AddProductToWholesaleOrder, new AddToOrder(order.OrderId, Paper.Value, 10, "Box"))
        .When("the client places the order", new PlaceOrder(order.OrderId))
        .ThenThrows<DomainError>("placing the order is refused")
        .And("the client can still ask for an offer",
            WholesaleOrderingServiceBehaviors.CalculateOffer, new GetOffer(order.OrderId, "PLN"), out var offer)
        .And("the offer is for ten boxes of paper", offer.Quotes is [{ Amount: 10, UnitCode: "Box" }])
        .When("the client places the order again", new PlaceOrder(order.OrderId))
        .ThenThrows<DomainError>("placing the order is refused again");

    [Fact]
    public Task OrderWithAProductAddedAfterTheConfirmationIsNotPlaced() => Bdd.Scenario()
        .Rule(OrderIsPlacedOnlyWithConfirmedPrices).Via(sales.Driver, TestContext.Current.CancellationToken)
        .Given("an order of a client", WholesaleOrderingServiceBehaviors.CreateWholesaleOrder, new CreateOrder(ClientId.New()), out var order)
        .And("ten boxes of paper in it",
            WholesaleOrderingServiceBehaviors.AddProductToWholesaleOrder, new AddToOrder(order.OrderId, Paper.Value, 10, "Box"))
        .And("an offer for the order", WholesaleOrderingServiceBehaviors.CalculateOffer, new GetOffer(order.OrderId, "PLN"), out var offer)
        .And("the offer confirmed by the client",
            WholesaleOrderingServiceBehaviors.ConfirmOffer, new ConfirmOffer(order.OrderId, "PLN", offer.Quotes))
        .And("five boxes of pens added to the order afterwards",
            WholesaleOrderingServiceBehaviors.AddProductToWholesaleOrder, new AddToOrder(order.OrderId, Pens.Value, 5, "Box"))
        .When("the client places the order", new PlaceOrder(order.OrderId))
        .ThenThrows<DomainError>("placing the order is refused, as the price of the pens is not confirmed");
}
