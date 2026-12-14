using MyCompany.ECommerce.Sales.Clients;
using MyCompany.ECommerce.Sales.Specs.Support;
using MyCompany.ECommerce.Sales.WholesaleOrdering;
using MyCompany.ECommerce.TechnicalStuff.Domain;
using NoesisVision.BddToolkit;
using Xunit;
using static MyCompany.ECommerce.Sales.Specs.Actors;
using static MyCompany.ECommerce.Sales.Specs.Support.Sample;

namespace MyCompany.ECommerce.Sales.Specs.WholesaleOrdering;

/// <summary>
/// A manual process, run at more than one level.
/// <para>
/// Every step, Given and Then included, is an actor running a behavior, or a condition on an
/// output of an earlier step. So a scenario never reaches into the application, and a driver
/// alone decides what "run this behavior" means: a call on a handler from the DI container,
/// or an HTTP request to the running application. Each level is a class, so each scenario is
/// a separate test at each level. The actors are the shared ones of <see cref="Actors"/>.
/// </para>
/// </summary>
public abstract class WholesaleOrderingProcess(Level level) : IDisposable
{
    private static readonly ManualProcess WholesaleOrdering = Bdd.ManualProcess();

    private readonly SalesTestHost _sales = SalesTestHost.Start();

    private Driver Driver => field ??= _sales.DriverAt(level);

    [Fact]
    public Task ClientPlacesAnOrderAfterConfirmingTheOffer() => Bdd.Scenario()
        .ManualProcess(WholesaleOrdering).Via(Driver)
        .Given("the sales representative created an order for a client",
            SalesRepresentative, WholesaleOrderingServiceBehaviors.CreateWholesaleOrder, new CreateOrder(ClientId.New()), out var order)
        .And("added ten boxes of paper to it",
            SalesRepresentative, WholesaleOrderingServiceBehaviors.AddProductToWholesaleOrder, new AddToOrder(order.OrderId, Paper.Value, 10, "Box"))
        .When("the client asks for an offer",
            Client, WholesaleOrderingServiceBehaviors.CalculateOffer, new GetOffer(order.OrderId, "PLN"), out var offer)
        .Then("the offer is 1000 PLN for ten boxes of paper",
            offer.Quotes is [{ Amount: 10, UnitCode: "Box", Price: 1000, CurrencyCode: "PLN" }])
        .When("the client confirms the offer",
            Client, WholesaleOrderingServiceBehaviors.ConfirmOffer, new ConfirmOffer(order.OrderId, "PLN", offer.Quotes), out var confirmed)
        .Then("the confirmed prices are the offered ones", confirmed.Quotes.SequenceEqual(offer.Quotes))
        .When("the client places the order",
            Client, WholesaleOrderingServiceBehaviors.PlaceWholesaleOrder, new PlaceOrder(order.OrderId), out var orderPlaced)
        .Then("the order is placed today", orderPlaced.OrderId == order.OrderId && orderPlaced.PlacedOn == Today);

    [Fact]
    public Task OrderCanNotBePlacedBeforeTheOfferIsConfirmed() => Bdd.Scenario()
        .ManualProcess(WholesaleOrdering).Via(Driver)
        .Given("the sales representative created an order for a client",
            SalesRepresentative, WholesaleOrderingServiceBehaviors.CreateWholesaleOrder, new CreateOrder(ClientId.New()), out var order)
        .And("added ten boxes of paper to it",
            SalesRepresentative, WholesaleOrderingServiceBehaviors.AddProductToWholesaleOrder, new AddToOrder(order.OrderId, Paper.Value, 10, "Box"))
        .When("the client places the order", Client, WholesaleOrderingServiceBehaviors.PlaceWholesaleOrder, new PlaceOrder(order.OrderId))
        .ThenThrows<DomainError>("placing the order is refused")
        .Then("the client can still ask for an offer",
            Client, WholesaleOrderingServiceBehaviors.CalculateOffer, new GetOffer(order.OrderId, "PLN"), out var offer)
        .And("the offer is for ten boxes of paper", offer.Quotes is [{ Amount: 10, UnitCode: "Box" }]);

    public void Dispose() => _sales.Dispose();
}
