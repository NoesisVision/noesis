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
    private static readonly Rule<(DateTime, ExchangeRate), Nothing> EveryProductOfAPlacedOrderHasAConfirmedPrice =
        Bdd.Rule(RuleKind.Validation).For(OrderBehaviors.Place);

    private static readonly Rule<(DateTime, ExchangeRate), Nothing> EmptyOrderIsNotPlaced =
        Bdd.Rule(RuleKind.Validation).For(OrderBehaviors.Place);

    private static readonly Rule<(DateTime, ExchangeRate), Nothing> PlacingAPlacedOrderAgainChangesNothing =
        Bdd.Rule(RuleKind.StateChange).For(OrderBehaviors.Place);

    private static readonly DateTime NineInTheMorning = Today.AddHours(9);

    private readonly Order _order = OrderWith();

    [Fact]
    public Task OrderWithPricesConfirmedOnlyForSomeProductsIsNotPlaced() => Bdd.Scenario()
        .Rule(EveryProductOfAPlacedOrderHasAConfirmedPrice).On(_order)
        .Given("an order with ten boxes of paper and five boxes of pens",
            () => { _order.Add(TenBoxesOfPaper); _order.Add(FiveBoxesOfPens); })
        .And("the client confirmed 1000 PLN for the paper, valid until tomorrow, but no price for the pens",
            () => _order.ConfirmPrices(StandardOffer, ZlotyRate, new AllowAnyPriceChanges(), Today, Tomorrow))
        .When("the client places the order", Today, ZlotyRate)
        .ThenThrows<DomainError>("placing the order is refused")
        .And("the order is not placed", !_order.IsPlaced);

    [Fact]
    public Task OrderWithoutProductsIsNotPlaced() => Bdd.Scenario()
        .Rule(EmptyOrderIsNotPlaced).On(_order)
        .Given("an order with no products", () => { })
        .When("the client places the order", Today, ZlotyRate)
        .ThenThrows<DomainError>("placing the order is refused")
        .And("the order is not placed", !_order.IsPlaced);

    [Fact]
    public Task OrderPlacedAgainKeepsItsPlacingTime() => Bdd.Scenario()
        .Rule(PlacingAPlacedOrderAgainChangesNothing).On(_order)
        .Given("an order with ten boxes of paper", () => _order.Add(TenBoxesOfPaper))
        .And("the client confirmed 1000 PLN for the paper, valid until tomorrow",
            () => _order.ConfirmPrices(StandardOffer, ZlotyRate, new AllowAnyPriceChanges(), Today, Tomorrow))
        .And("the client placed the order at 9:00", () => _order.Place(NineInTheMorning))
        .When("the client places the order again at 10:00", NineInTheMorning.AddHours(1), ZlotyRate)
        .Then("the order is still placed at 9:00", _order.PlacedOn == NineInTheMorning);
}
