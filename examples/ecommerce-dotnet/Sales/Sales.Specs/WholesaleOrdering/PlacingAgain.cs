using MyCompany.ECommerce.Sales.Clients;
using MyCompany.ECommerce.Sales.Commons;
using MyCompany.ECommerce.Sales.Products;
using MyCompany.ECommerce.Sales.Specs.Support;
using MyCompany.ECommerce.Sales.WholesaleOrdering;
using NoesisVision.BddToolkit;
using Xunit;
using static MyCompany.ECommerce.Sales.Specs.Support.Sample;

namespace MyCompany.ECommerce.Sales.Specs.WholesaleOrdering;

public sealed class PlacingAgain(SalesAtApplicationServiceLevel sales) : IClassFixture<SalesAtApplicationServiceLevel>
{
    private static readonly Rule<PlaceOrder, OrderPlaced> PlacingOfAnOrderIsAnnouncedOnlyOnce =
        Bdd.Rule(RuleKind.Post).For(WholesaleOrderingServiceBehaviors.PlaceWholesaleOrder);

    private static readonly DateTime NineInTheMorning = Today.AddHours(9);

    [Fact]
    public Task OrderPlacedAgainIsNotAnnouncedAgain() => Bdd.Scenario()
        .Rule(PlacingOfAnOrderIsAnnouncedOnlyOnce).Via(sales.Driver, TestContext.Current.CancellationToken)
        .Given("it is 9:00", TimeBehaviors.TimeIs, NineInTheMorning)
        .And("an order of a client",
            WholesaleOrderingServiceBehaviors.CreateWholesaleOrder, new CreateOrder(ClientId.New()), out var order)
        .And("ten boxes of paper in it",
            WholesaleOrderingServiceBehaviors.AddProductToWholesaleOrder,
            new AddToOrder(order.OrderId, Paper, 10, AmountUnit.Box))
        .And("an offer for the order",
            WholesaleOrderingServiceBehaviors.CalculateOffer, new GetOffer(order.OrderId, Currency.PLN), out var offer)
        .And("the offer confirmed by the client",
            WholesaleOrderingServiceBehaviors.ConfirmOffer, new ConfirmOffer(order.OrderId, Currency.PLN, offer.Quotes))
        .And("the order placed by the client at 9:00",
            WholesaleOrderingServiceBehaviors.PlaceWholesaleOrder, new PlaceOrder(order.OrderId))
        .And("an hour passed", TimeBehaviors.TimePasses, TimeSpan.FromHours(1))
        .When("the client places the order again", new PlaceOrder(order.OrderId), out var orderPlaced)
        .Then("the order is still placed at 9:00", orderPlaced.PlacedOn == NineInTheMorning)
        .And("the announcements about the order", AnnouncementBehaviors.AnnouncementsAbout, order.OrderId, out var announcements)
        .And("announce its placing only once", announcements.OfType<OrderPlaced>().Count() == 1);
}
