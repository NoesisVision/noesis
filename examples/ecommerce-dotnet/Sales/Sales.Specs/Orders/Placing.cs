using MyCompany.ECommerce.Sales.ExchangeRates;
using MyCompany.ECommerce.Sales.Orders;
using MyCompany.ECommerce.Sales.Orders.PriceChanges;
using NoesisVision.BddToolkit;
using NoesisVision.TechToolkit;
using Xunit;
using static MyCompany.ECommerce.Sales.Specs.Support.Sample;

namespace MyCompany.ECommerce.Sales.Specs.Orders;

public class Placing
{
    private static readonly Rule<(DateTime, ExchangeRateProvider), IReadOnlyList<Order.StateChanged>> EveryProductOfAPlacedOrderHasAConfirmedPrice =
        Bdd.Rule(RuleKind.Validation).For(OrderBehaviors.Place);

    private static readonly Rule<(DateTime, ExchangeRateProvider), IReadOnlyList<Order.StateChanged>> EmptyOrderIsNotPlaced =
        Bdd.Rule(RuleKind.Validation).For(OrderBehaviors.Place);

    private static readonly Rule<(DateTime, ExchangeRateProvider), IReadOnlyList<Order.StateChanged>> PlacingAPlacedOrderAgainChangesNothing =
        Bdd.Rule(RuleKind.StateChange).For(OrderBehaviors.Place);

    private static readonly DateTime NineInTheMorning = Today.AddHours(9);

    private readonly Order _order = OrderWith();

    [Fact]
    public Task OrderWithPricesConfirmedOnlyForSomeProductsIsNotPlaced() => Bdd.Scenario()
        .Rule(EveryProductOfAPlacedOrderHasAConfirmedPrice).On(_order)
        .Given("an order with ten boxes of paper and five boxes of pens",
            async () => { await _order.Add(TenBoxesOfPaper); await _order.Add(FiveBoxesOfPens); })
        .And("the client confirmed 1000 PLN for the paper, valid until tomorrow, but no price for the pens",
            () => _order.ConfirmPrices(StandardOffer, ZlotyRate, new AllowAnyPriceChanges(), Today, Tomorrow))
        .When("the client places the order", Today, RoundExchangeRates)
        .ThenThrows<DomainError>("placing the order is refused")
        .And("the order is not placed", !_order.WasPlaced());

    [Fact]
    public Task OrderWithoutProductsIsNotPlaced() => Bdd.Scenario()
        .Rule(EmptyOrderIsNotPlaced).On(_order)
        .Given("an order with no products", () => { })
        .When("the client places the order", Today, RoundExchangeRates)
        .ThenThrows<DomainError>("placing the order is refused")
        .And("the order is not placed", !_order.WasPlaced());

    [Fact]
    public Task OrderPlacedAgainKeepsItsPlacingTime() => Bdd.Scenario()
        .Rule(PlacingAPlacedOrderAgainChangesNothing).On(_order)
        .Given("an order with ten boxes of paper", () => _order.Add(TenBoxesOfPaper))
        .And("the client confirmed 1000 PLN for the paper, valid until tomorrow",
            () => _order.ConfirmPrices(StandardOffer, ZlotyRate, new AllowAnyPriceChanges(), Today, Tomorrow))
        .And("the client placed the order at 9:00", () => _order.Place(NineInTheMorning))
        .When("the client places the order again at 10:00", NineInTheMorning.AddHours(1), RoundExchangeRates, out var stateChanges)
        .Then("placing it again changes nothing", stateChanges.Count == 0)
        .And("the order stays placed at 9:00, as it was placed once",
            _order.NewStateChanges.Count(stateChange => stateChange is Order.Placed) == 1 &&
            _order.NewStateChanges.Contains(new Order.Placed(NineInTheMorning)));
}
