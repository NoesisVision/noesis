using MyCompany.ECommerce.Sales.Orders;
using MyCompany.ECommerce.Sales.Orders.PriceChanges;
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
public sealed class PriceConfirmation
{
    private static readonly ConfirmPricesRule PricesOfPlacedOrderAreFinal =
        Bdd.Rule(RuleKind.Validation).For(OrderBehaviors.ConfirmPrices);

    private static readonly ConfirmPricesRule OfferMustBeForProductsOfTheOrderInTheOrderedAmounts =
        Bdd.Rule(RuleKind.Validation).For(OrderBehaviors.ConfirmPrices);

    private static readonly ConfirmPricesRule PricesOfAnOrderAreAgreedInOneCurrency =
        Bdd.Rule(RuleKind.Validation).For(OrderBehaviors.ConfirmPrices);

    private static readonly ConfirmPricesRule FinalPriceOfAProductIsNotChanged =
        Bdd.Rule(RuleKind.Validation).For(OrderBehaviors.ConfirmPrices);

    private readonly Order _order = EmptyOrder();

    private readonly Order _orderWithAFinalPrice = Order.RestoreFrom(
        OrderId.New(),
        maxTotalCost: Pln(10_000),
        placedOn: null,
        [new Order.Item(TenBoxesOfPaper, new Order.FinalAgreement(Pln(1000)))]);

    [Fact]
    public Task PricesCanBeConfirmedBeforeOrderIsPlaced() => Bdd.Scenario()
        .Rule(PricesOfPlacedOrderAreFinal).On(_order)
        .Given("an order with ten boxes of paper", () => _order.Add(TenBoxesOfPaper))
        .When("the client confirms 1000 PLN for the paper, valid until tomorrow",
            StandardOffer, ZlotyRate, new AllowAnyPriceChanges(), Today, Tomorrow)
        .Then("the order can be placed", () => _order.Place(Today));

    [Fact]
    public Task ConfirmedPricesCanBeChangedBeforeOrderIsPlaced() => Bdd.Scenario()
        .Rule(PricesOfPlacedOrderAreFinal).On(_order)
        .Given("an order with ten boxes of paper", () => _order.Add(TenBoxesOfPaper))
        .And("the client confirmed 1000 PLN for the paper, valid until tomorrow",
            () => _order.ConfirmPrices(StandardOffer, ZlotyRate, new AllowAnyPriceChanges(), Today, Tomorrow))
        .When("the client confirms 900 PLN for the paper, valid until tomorrow",
            BetterOffer, ZlotyRate, new AllowAnyPriceChanges(), Today, Tomorrow, out var stateChanges)
        .Then("the paper is agreed at 900 PLN", stateChanges.Are(PriceAgreed(BoxOf(Paper), Pln(900), Tomorrow)));

    [Fact]
    public Task PricesCanNotBeConfirmedAfterOrderIsPlaced() => Bdd.Scenario()
        .Rule(PricesOfPlacedOrderAreFinal).On(_order)
        .Given("an order with ten boxes of paper", () => _order.Add(TenBoxesOfPaper))
        .And("the client confirmed 1000 PLN for the paper, valid until tomorrow",
            () => _order.ConfirmPrices(StandardOffer, ZlotyRate, new AllowAnyPriceChanges(), Today, Tomorrow))
        .And("the order was placed", () => _order.Place(Today))
        .When("the client confirms 900 PLN for the paper, valid until tomorrow",
            BetterOffer, ZlotyRate, new AllowAnyPriceChanges(), Today, Tomorrow)
        .ThenThrows<OrderAlreadyPlaced>("the confirmation is refused")
        .And("the paper is not agreed at 900 PLN",
            !_order.NewStateChanges.Contains(PriceAgreed(BoxOf(Paper), Pln(900), Tomorrow)));

    [Theory]
    [InlineData(10, 5)]
    [InlineData(10, 20)]
    public Task OfferForAnotherAmountIsRefused(int ordered, int offered) => Bdd.Scenario()
        .Rule(OfferMustBeForProductsOfTheOrderInTheOrderedAmounts).On(_order)
        .Given($"an order with {ordered} boxes of paper", () => _order.Add(Boxes(Paper, ordered)))
        .When($"the client confirms an offer for {offered} boxes of paper",
            OfferFor(Boxes(Paper, offered), 1000), ZlotyRate, new AllowAnyPriceChanges(), Today, Tomorrow)
        .ThenThrows<DomainError>("the confirmation is refused",
            refusal => refusal.Message == "The offer has a product or an amount that is not in the order.");

    [Fact]
    public Task OfferForAnotherUnitIsRefused() => Bdd.Scenario()
        .Rule(OfferMustBeForProductsOfTheOrderInTheOrderedAmounts).On(_order)
        .Given("an order with ten boxes of paper", () => _order.Add(TenBoxesOfPaper))
        .When("the client confirms an offer for ten pallets of paper",
            OfferFor(Pallets(Paper, 10), 10_000), ZlotyRate, new AllowAnyPriceChanges(), Today, Tomorrow)
        .ThenThrows<DomainError>("the confirmation is refused",
            refusal => refusal.Message == "The offer has a product or an amount that is not in the order.");

    [Fact]
    public Task OfferForAProductOutsideTheOrderIsRefused() => Bdd.Scenario()
        .Rule(OfferMustBeForProductsOfTheOrderInTheOrderedAmounts).On(_order)
        .Given("an order with ten boxes of paper", () => _order.Add(TenBoxesOfPaper))
        .When("the client confirms an offer for ten boxes of paper and five boxes of pens",
            PaperAndPensOffer, ZlotyRate, new AllowAnyPriceChanges(), Today, Tomorrow)
        .ThenThrows<DomainError>("the confirmation is refused",
            refusal => refusal.Message == "The offer has a product or an amount that is not in the order.");

    [Fact]
    public Task OfferForSomeProductsOfTheOrderIsConfirmed() => Bdd.Scenario()
        .Rule(OfferMustBeForProductsOfTheOrderInTheOrderedAmounts).On(_order)
        .Given("an order with ten boxes of paper and five boxes of pens",
            async () => { await _order.Add(TenBoxesOfPaper); await _order.Add(FiveBoxesOfPens); })
        .When("the client confirms 1000 PLN for the paper, valid until tomorrow",
            StandardOffer, ZlotyRate, new AllowAnyPriceChanges(), Today, Tomorrow, out var stateChanges)
        .Then("the paper is agreed at 1000 PLN, and the pens still wait for a price",
            stateChanges.Are(PriceAgreed(BoxOf(Paper), Pln(1000), Tomorrow)));

    [Fact]
    public Task PricesCanBeConfirmedInEuros() => Bdd.Scenario()
        .Rule(PricesOfAnOrderAreAgreedInOneCurrency).On(_order)
        .Given("an order with ten boxes of paper", () => _order.Add(TenBoxesOfPaper))
        .When("the client confirms 250 EUR for the paper, valid until tomorrow",
            EuroOfferFor(TenBoxesOfPaper, 250), EuroRate, new AllowAnyPriceChanges(), Today, Tomorrow, out var stateChanges)
        .Then("the paper is agreed at 250 EUR", stateChanges.Are(PriceAgreed(BoxOf(Paper), Eur(250), Tomorrow)));

    [Fact]
    public Task PricesInAnotherCurrencyThanTheAgreedOnesAreRefused() => Bdd.Scenario()
        .Rule(PricesOfAnOrderAreAgreedInOneCurrency).On(_order)
        .Given("an order with ten boxes of paper", () => _order.Add(TenBoxesOfPaper))
        .And("the client confirmed 1000 PLN for the paper, valid until tomorrow",
            () => _order.ConfirmPrices(StandardOffer, ZlotyRate, new AllowAnyPriceChanges(), Today, Tomorrow))
        .When("the client confirms 250 EUR for the paper, valid until tomorrow",
            EuroOfferFor(TenBoxesOfPaper, 250), EuroRate, new AllowAnyPriceChanges(), Today, Tomorrow)
        .ThenThrows<DomainError>("the confirmation is refused",
            refusal => refusal.Message == "The prices of an order are agreed in one currency.")
        .And("the paper is not agreed in euros", !_order.NewStateChanges.Contains(PriceAgreed(BoxOf(Paper), Eur(250), Tomorrow)));

    [Fact]
    public Task FinalPriceIsNotConfirmedAgain() => Bdd.Scenario()
        .Rule(FinalPriceOfAProductIsNotChanged).On(_orderWithAFinalPrice)
        .Given("an order with ten boxes of paper at a final price of 1000 PLN", () => { })
        .When("the client confirms 900 PLN for the paper, valid until tomorrow",
            BetterOffer, ZlotyRate, new AllowAnyPriceChanges(), Today, Tomorrow)
        .ThenThrows<DomainError>("the confirmation is refused",
            refusal => refusal.Message == "The offer has a product whose price is final.");
}
