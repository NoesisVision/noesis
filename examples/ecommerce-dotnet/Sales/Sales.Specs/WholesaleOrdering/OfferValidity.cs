using MyCompany.ECommerce.Sales.Clients;
using MyCompany.ECommerce.Sales.Commons;
using MyCompany.ECommerce.Sales.Orders;
using MyCompany.ECommerce.Sales.Products;
using MyCompany.ECommerce.Sales.Specs.Support;
using MyCompany.ECommerce.Sales.WholesaleOrdering;
using NodaTime;
using static MyCompany.ECommerce.Sales.Specs.Support.Sample;

namespace MyCompany.ECommerce.Sales.Specs.WholesaleOrdering;

/// <summary>
/// Scenarios in which time passes: each sets the time first, as the tests of a class share one
/// application, and its clock.
/// </summary>
public sealed class OfferValidity(SalesAtApplicationServiceLevel sales) : IClassFixture<SalesAtApplicationServiceLevel>
{
    private static readonly Rule<PlaceOrder, OrderPlaced> ConfirmedOfferIsValidFor24Hours =
        Bdd.Rule(RuleKind.Validation).For(WholesaleOrderingServiceBehaviors.PlaceWholesaleOrder);

    private static readonly Instant NineInTheMorning = Today + Duration.FromHours(9);

    [Fact]
    public Task OrderIsPlacedUpTo24HoursAfterTheConfirmation() => Bdd.Scenario()
        .Rule(ConfirmedOfferIsValidFor24Hours).Via(sales.Driver, TestContext.Current.CancellationToken)
        .Given("it is 9:00", TimeBehaviors.TimeIs, NineInTheMorning)
        .And("an order of a client",
            WholesaleOrderingServiceBehaviors.CreateWholesaleOrder, new CreateOrder(ClientId.New()), out var order)
        .And("ten boxes of paper in it",
            WholesaleOrderingServiceBehaviors.AddProductToWholesaleOrder,
            new AddToOrder(order.OrderId, Paper, 10, AmountUnit.Box))
        .And("an offer for the order",
            WholesaleOrderingServiceBehaviors.CalculateOffer, new GetOffer(order.OrderId, Currency.PLN), out var offer)
        .And("the offer confirmed by the client at 9:00",
            WholesaleOrderingServiceBehaviors.ConfirmOffer, new ConfirmOffer(order.OrderId, Currency.PLN, offer.Quotes))
        .And("exactly 24 hours passed", TimeBehaviors.TimePasses, Duration.FromHours(24))
        .When("the client places the order", new PlaceOrder(order.OrderId), out var orderPlaced)
        .Then("the order is placed at 9:00 the next day, still in time",
            orderPlaced.PlacedOn == NineInTheMorning + Duration.FromDays(1));

    [Fact]
    public Task OrderIsNotPlacedMoreThan24HoursAfterTheConfirmation() => Bdd.Scenario()
        .Rule(ConfirmedOfferIsValidFor24Hours).Via(sales.Driver, TestContext.Current.CancellationToken)
        .Given("it is 9:00", TimeBehaviors.TimeIs, NineInTheMorning)
        .And("an order of a client",
            WholesaleOrderingServiceBehaviors.CreateWholesaleOrder, new CreateOrder(ClientId.New()), out var order)
        .And("ten boxes of paper in it",
            WholesaleOrderingServiceBehaviors.AddProductToWholesaleOrder,
            new AddToOrder(order.OrderId, Paper, 10, AmountUnit.Box))
        .And("an offer for the order",
            WholesaleOrderingServiceBehaviors.CalculateOffer, new GetOffer(order.OrderId, Currency.PLN), out var offer)
        .And("the offer confirmed by the client at 9:00",
            WholesaleOrderingServiceBehaviors.ConfirmOffer, new ConfirmOffer(order.OrderId, Currency.PLN, offer.Quotes))
        .And("24 hours and 1 minute passed", TimeBehaviors.TimePasses, Duration.FromHours(24) + Duration.FromMinutes(1))
        .When("the client places the order", new PlaceOrder(order.OrderId))
        .ThenThrows<PricesNotConfirmed>("placing the order is refused")
        .And("the client asks for a new offer",
            WholesaleOrderingServiceBehaviors.CalculateOffer, new GetOffer(order.OrderId, Currency.PLN), out var newOffer)
        .And("confirms it",
            WholesaleOrderingServiceBehaviors.ConfirmOffer, new ConfirmOffer(order.OrderId, Currency.PLN, newOffer.Quotes))
        .When("the client places the order again", new PlaceOrder(order.OrderId), out var orderPlaced)
        .Then("the order is placed at 9:01 the next day",
            orderPlaced.PlacedOn == NineInTheMorning + Duration.FromDays(1) + Duration.FromMinutes(1));
}
