using MyCompany.ECommerce.Sales.Orders;
using MyCompany.ECommerce.Sales.Orders.PriceChanges;
using MyCompany.ECommerce.Sales.Pricing;
using MyCompany.ECommerce.Sales.Products;
using MyCompany.ECommerce.TechnicalStuff.Domain;
using NoesisVision.BddToolkit;
using Xunit;
using static MyCompany.ECommerce.Sales.Specs.Support.Sample;

namespace MyCompany.ECommerce.Sales.Specs.Orders;

/// <summary>
/// Rules about a behavior of a building block the test creates itself: here, an aggregate.
/// <para>
/// A rule names its behavior; When gives a name and the inputs, as plain arguments, and runs
/// that behavior only, on the subject given by On. Given and Then are plain code on the
/// subject. A [Theory] is a scenario with an examples table: its parameters fill the holes
/// in the step names.
/// </para>
/// </summary>
public class PriceConfirmation
{
    // Two rules about one behavior.
    private static readonly Rule<(Offer, PriceChangesPolicy), Nothing> PricesOfPlacedOrderAreFinal =
        Bdd.Rule(RuleKind.Validation).For(OrderBehaviors.ConfirmPrices);

    private static readonly Rule<(Offer, PriceChangesPolicy), Nothing> OfferMustMatchTheOrder =
        Bdd.Rule(RuleKind.Validation).For(OrderBehaviors.ConfirmPrices);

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
