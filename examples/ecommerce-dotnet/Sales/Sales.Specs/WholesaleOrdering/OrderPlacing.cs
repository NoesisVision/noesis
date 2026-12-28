using MyCompany.ECommerce.Sales.Clients;
using MyCompany.ECommerce.Sales.Commons;
using MyCompany.ECommerce.Sales.Orders;
using MyCompany.ECommerce.Sales.Products;
using MyCompany.ECommerce.Sales.Specs.Support;
using MyCompany.ECommerce.Sales.WholesaleOrdering;
using NoesisVision.TechToolkit.Validation;
using static MyCompany.ECommerce.Sales.Specs.Support.Sample;

namespace MyCompany.ECommerce.Sales.Specs.WholesaleOrdering;

public abstract class OrderPlacing(Driver driver)
{
    private static readonly Rule<PlaceOrder, OrderPlaced> OrderIsPlacedOnlyWithConfirmedPrices =
        Bdd.Rule(RuleKind.Validation).For(WholesaleOrderingServiceBehaviors.PlaceWholesaleOrder);

    private static readonly Rule<PlaceOrder, OrderPlaced> OnlyAnExistingOrderIsPlaced =
        Bdd.Rule(RuleKind.Validation).For(WholesaleOrderingServiceBehaviors.PlaceWholesaleOrder);

    [Fact]
    public Task OrderWithConfirmedPricesIsPlaced() => Bdd.Scenario()
        .Rule(OrderIsPlacedOnlyWithConfirmedPrices).Via(driver, TestContext.Current.CancellationToken)
        .Given("an order of a client",
            WholesaleOrderingServiceBehaviors.CreateWholesaleOrder, new CreateOrder(ClientId.New()), out var order)
        .And("ten boxes of paper in it",
            WholesaleOrderingServiceBehaviors.AddProductToWholesaleOrder,
            new AddToOrder(order.OrderId, Paper, 10, AmountUnit.Box))
        .And("an offer for the order",
            WholesaleOrderingServiceBehaviors.CalculateOffer, new GetOffer(order.OrderId, Currency.PLN), out var offer)
        .And("the offer confirmed by the client",
            WholesaleOrderingServiceBehaviors.ConfirmOffer, new ConfirmOffer(order.OrderId, Currency.PLN, offer.Quotes))
        .When("the client places the order", new PlaceOrder(order.OrderId), out var orderPlaced)
        .Then("the order is placed today", orderPlaced.PlacedOn == Today);

    [Fact]
    public Task OrderWithoutConfirmedPricesIsNotPlaced() => Bdd.Scenario()
        .Rule(OrderIsPlacedOnlyWithConfirmedPrices).Via(driver, TestContext.Current.CancellationToken)
        .Given("an order of a client",
            WholesaleOrderingServiceBehaviors.CreateWholesaleOrder, new CreateOrder(ClientId.New()), out var order)
        .And("ten boxes of paper in it",
            WholesaleOrderingServiceBehaviors.AddProductToWholesaleOrder,
            new AddToOrder(order.OrderId, Paper, 10, AmountUnit.Box))
        .When("the client places the order", new PlaceOrder(order.OrderId))
        .ThenThrows<PricesNotConfirmed>("placing the order is refused")
        .And("the client can still ask for an offer",
            WholesaleOrderingServiceBehaviors.CalculateOffer, new GetOffer(order.OrderId, Currency.PLN), out var offer)
        .And("the offer is for ten boxes of paper", offer.Quotes is [{ Amount: 10, Unit: AmountUnit.Box }])
        .When("the client places the order again", new PlaceOrder(order.OrderId))
        .ThenThrows<PricesNotConfirmed>("placing the order is refused again");

    [Fact]
    public Task OrderWithAProductAddedAfterTheConfirmationIsNotPlaced() => Bdd.Scenario()
        .Rule(OrderIsPlacedOnlyWithConfirmedPrices).Via(driver, TestContext.Current.CancellationToken)
        .Given("an order of a client",
            WholesaleOrderingServiceBehaviors.CreateWholesaleOrder, new CreateOrder(ClientId.New()), out var order)
        .And("ten boxes of paper in it",
            WholesaleOrderingServiceBehaviors.AddProductToWholesaleOrder,
            new AddToOrder(order.OrderId, Paper, 10, AmountUnit.Box))
        .And("an offer for the order",
            WholesaleOrderingServiceBehaviors.CalculateOffer, new GetOffer(order.OrderId, Currency.PLN), out var offer)
        .And("the offer confirmed by the client",
            WholesaleOrderingServiceBehaviors.ConfirmOffer, new ConfirmOffer(order.OrderId, Currency.PLN, offer.Quotes))
        .And("five boxes of pens added to the order afterwards",
            WholesaleOrderingServiceBehaviors.AddProductToWholesaleOrder, new AddToOrder(order.OrderId, Pens, 5, AmountUnit.Box))
        .When("the client places the order", new PlaceOrder(order.OrderId))
        .ThenThrows<PricesNotConfirmed>("placing the order is refused, as the price of the pens is not confirmed");

    [Fact]
    public Task OrderWithoutItsIdIsRefused() => Bdd.Scenario()
        .Rule(OnlyAnExistingOrderIsPlaced).Via(driver, TestContext.Current.CancellationToken)
        .When("the client places an order without saying which", new PlaceOrder(OrderId: default))
        .ThenThrows<InputValidationException>("placing the order is refused, for want of its id",
            refusal => refusal.IsOnlyAbout("orderId"));

    [Fact]
    public Task OrderNeverCreatedIsNotFound() => Bdd.Scenario()
        .Rule(OnlyAnExistingOrderIsPlaced).Via(driver, TestContext.Current.CancellationToken)
        .When("the client places an order that was never created", new PlaceOrder(OrderId.New()))
        .ThenThrows<NotFoundException>("the order is not found");
}
