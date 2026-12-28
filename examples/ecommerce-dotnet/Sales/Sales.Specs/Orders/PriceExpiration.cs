using MyCompany.ECommerce.Sales.ExchangeRates;
using MyCompany.ECommerce.Sales.Orders;
using MyCompany.ECommerce.Sales.Orders.PriceChanges;
using NoesisVision.BddToolkit;
using NoesisVision.TechToolkit;
using Xunit;
using static MyCompany.ECommerce.Sales.Specs.Support.Sample;

namespace MyCompany.ECommerce.Sales.Specs.Orders;

using PlaceRule = Rule<
    (DateTime, ExchangeRateProvider),
    IReadOnlyList<Order.StateChanged>>;

public class PriceExpiration
{
    private static readonly PlaceRule OrderIsPlacedOnlyWhileItsConfirmedPricesAreValid =
        Bdd.Rule(RuleKind.Validation).For(OrderBehaviors.Place);

    private static readonly DateTime Noon = Today.AddHours(12);

    private readonly Order _order = EmptyOrder();

    [Theory]
    [InlineData(11)]
    [InlineData(12)]
    public Task OrderIsPlacedUntilThePricesExpire(int hour) => Bdd.Scenario()
        .Rule(OrderIsPlacedOnlyWhileItsConfirmedPricesAreValid).On(_order)
        .Given("an order with ten boxes of paper", () => _order.Add(TenBoxesOfPaper))
        .And("the client confirmed 1000 PLN for the paper, valid until noon",
            () => _order.ConfirmPrices(StandardOffer, ZlotyRate, new AllowAnyPriceChanges(), Today, Noon))
        .When($"the client places the order at {hour}:00", Today.AddHours(hour), RoundExchangeRates, out var stateChanges)
        .Then($"the order is placed at {hour}:00", stateChanges.Are(new Order.Placed(Today.AddHours(hour))));

    [Fact]
    public Task OrderIsNotPlacedAfterThePricesExpire() => Bdd.Scenario()
        .Rule(OrderIsPlacedOnlyWhileItsConfirmedPricesAreValid).On(_order)
        .Given("an order with ten boxes of paper", () => _order.Add(TenBoxesOfPaper))
        .And("the client confirmed 1000 PLN for the paper, valid until noon",
            () => _order.ConfirmPrices(StandardOffer, ZlotyRate, new AllowAnyPriceChanges(), Today, Noon))
        .When("the client places the order at 13:00", Today.AddHours(13), RoundExchangeRates)
        .ThenThrows<DomainError>("placing the order is refused")
        .And("the order is not placed", !_order.WasPlaced());
}
