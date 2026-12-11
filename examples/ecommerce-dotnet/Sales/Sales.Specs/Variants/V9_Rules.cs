using BddToolkit;
using MyCompany.ECommerce.Sales.Clients;
using MyCompany.ECommerce.Sales.Orders;
using MyCompany.ECommerce.Sales.Orders.PriceChanges;
using MyCompany.ECommerce.Sales.Pricing;
using MyCompany.ECommerce.Sales.Products;
using MyCompany.ECommerce.Sales.Specs.Support;
using MyCompany.ECommerce.Sales.WholesaleOrdering;
using MyCompany.ECommerce.TechnicalStuff.Domain;
using Xunit;
using static MyCompany.ECommerce.Sales.Specs.Support.Sample;

namespace MyCompany.ECommerce.Sales.Specs.Variants;

/// <summary>
/// Rules about a behavior of a building block the test creates itself: here, an aggregate.
/// <para>
/// A rule names its behavior; When gives a name and the inputs, as plain arguments, and runs
/// that behavior only, on the subject given by On. Given and Then are plain code on the
/// subject. A [Theory] is a scenario with an examples table: its parameters fill the holes
/// in the step names.
/// </para>
/// </summary>
public class V9_Rules_OfAggregate
{
    // Two rules about one behavior.
    private static readonly Rule<Order, (Offer, PriceChangesPolicy), Nothing> PricesOfPlacedOrderAreFinal =
        Bdd.Rule().For(Sales.Orders.Order.ConfirmPrices);

    private static readonly Rule<Order, (Offer, PriceChangesPolicy), Nothing> OfferMustMatchTheOrder =
        Bdd.Rule().For(Sales.Orders.Order.ConfirmPrices);

    private readonly Order _order = OrderWith();

    [Fact]
    public Task PricesCanBeConfirmedBeforeOrderIsPlaced() => Bdd.Scenario()
        .Rule(PricesOfPlacedOrderAreFinal).On(_order)
        .Given("an order with ten boxes of paper", () => _order.Add(TenBoxesOfPaper))
        .When("the client confirms a better offer", BetterOffer, new AllowAnyPriceChanges())
        .Then("the order can be placed", () => _order.Place(Today));

    [Fact]
    public Task PricesCanNotBeConfirmedAfterOrderIsPlaced() => Bdd.Scenario()
        .Rule(PricesOfPlacedOrderAreFinal).On(_order)
        .Given("an order with ten boxes of paper", () => _order.Add(TenBoxesOfPaper))
        .And("the client confirmed the standard offer",
            () => _order.ConfirmPrices(StandardOffer, new AllowAnyPriceChanges()))
        .And("the order was placed", () => _order.Place(Today))
        .When("the client confirms a better offer", BetterOffer, new AllowAnyPriceChanges())
        .ThenThrows<DomainError>("the confirmation is refused");

    [Theory]
    [InlineData(10, 5)]
    [InlineData(10, 20)]
    public Task OfferForAnotherAmountIsRefused(int ordered, int offered) => Bdd.Scenario()
        .Rule(OfferMustMatchTheOrder).On(_order)
        .Given($"an order with {ordered} boxes of paper", () => _order.Add(Boxes(ordered)))
        .When($"the client confirms an offer for {offered} boxes of paper",
            OfferFor(Boxes(offered), 1000), new AllowAnyPriceChanges())
        .ThenThrows<DomainError>("the confirmation is refused");

    private static ProductAmount Boxes(int amount) => ProductAmount.Of(Paper, amount, AmountUnit.Box);
}

/// <summary>
/// A rule about a behavior of a building block the application creates: here, a handler.
/// <para>
/// The handler comes from the DI container of the real application (Via a driver), with only
/// infrastructure faked. Given and Then go through behaviors too, with the same driver, so
/// the scenario does not reach into the application and can run at any level. An output
/// leaves a step through "out var" and is a plain value afterwards.
/// </para>
/// </summary>
public sealed class V9_Rules_OfHandler : IDisposable
{
    private static readonly Rule<PlaceOrderHandler, PlaceOrder, OrderPlaced> OrderIsPlacedOnlyWithConfirmedPrices =
        Bdd.Rule().For(Sales.WholesaleOrdering.PlaceOrderHandler.Handle);

    private readonly SalesTestHost _sales = SalesTestHost.Start();

    [Fact]
    public Task OrderWithConfirmedPricesIsPlaced() => Bdd.Scenario()
        .Rule(OrderIsPlacedOnlyWithConfirmedPrices).Via(_sales.DriverAt(Level.Handler))
        .Given("an order of a client", Sales.WholesaleOrdering.CreateOrderHandler.Handle, new CreateOrder(ClientId.New()), out var order)
        .And("ten boxes of paper in it",
            Sales.WholesaleOrdering.AddToOrderHandler.Handle, new AddToOrder(order.OrderId, Paper.Value, 10, "Box"))
        .And("an offer for the order", Sales.WholesaleOrdering.GetOfferHandler.Handle, new GetOffer(order.OrderId, "PLN"), out var offer)
        .And("the offer confirmed by the client",
            Sales.WholesaleOrdering.ConfirmOfferHandler.Handle, new ConfirmOffer(order.OrderId, "PLN", offer.Quotes))
        .When("the client places the order", new PlaceOrder(order.OrderId), out var orderPlaced)
        .Then("the order is placed today", orderPlaced.PlacedOn == Today);

    [Fact]
    public Task OrderWithoutConfirmedPricesIsNotPlaced() => Bdd.Scenario()
        .Rule(OrderIsPlacedOnlyWithConfirmedPrices).Via(_sales.DriverAt(Level.Handler))
        .Given("an order of a client", Sales.WholesaleOrdering.CreateOrderHandler.Handle, new CreateOrder(ClientId.New()), out var order)
        .And("ten boxes of paper in it",
            Sales.WholesaleOrdering.AddToOrderHandler.Handle, new AddToOrder(order.OrderId, Paper.Value, 10, "Box"))
        .When("the client places the order", new PlaceOrder(order.OrderId))
        .ThenThrows<DomainError>("placing the order is refused")
        .Then("the order still waits for an offer",
            Sales.WholesaleOrdering.GetOfferHandler.Handle, new GetOffer(order.OrderId, "PLN"), out var offer)
        .And("the offer is for ten boxes of paper", offer.Quotes is [{ Amount: 10, UnitCode: "Box" }]);

    public void Dispose() => _sales.Dispose();
}
