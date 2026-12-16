using MyCompany.ECommerce.Sales.Commons;
using MyCompany.ECommerce.Sales.ExchangeRates;
using MyCompany.ECommerce.Sales.Orders;
using MyCompany.ECommerce.Sales.Orders.PriceChanges;
using MyCompany.ECommerce.Sales.Pricing;
using MyCompany.ECommerce.Sales.Products;
using NoesisVision.BddToolkit;
using NoesisVision.TechToolkit;
using Xunit;
using static MyCompany.ECommerce.Sales.Specs.Support.Sample;

namespace MyCompany.ECommerce.Sales.Specs.Orders;

/// <summary>Risk Management gives each wholesale order the most it may cost when the order is created.</summary>
public class MaximumTotalCost
{
    private static readonly Rule<(ProductAmount, Offer, ExchangeRate), Nothing> ProductIsAddedOnlyIfTheOrderThenCostsNoMoreThanItsMaximum =
        Bdd.Rule(RuleKind.Validation).For(OrderBehaviors.AddProduct);

    private static readonly Rule<(Offer, ExchangeRate, PriceChangesPolicy, DateTime, DateTime), Nothing> PricesAreConfirmedOnlyIfTheOrderThenCostsNoMoreThanItsMaximum =
        Bdd.Rule(RuleKind.Validation).For(OrderBehaviors.ConfirmPrices);

    private static readonly Rule<(DateTime, ExchangeRate), Nothing> OrderIsPlacedOnlyIfItCostsNoMoreThanItsMaximum =
        Bdd.Rule(RuleKind.Validation).For(OrderBehaviors.Place);

    private readonly Order _order = OrderUpTo(Pln(1500));

    [Theory]
    [InlineData(250, 1250)]
    [InlineData(500, 1500)]
    public Task ProductIsAddedWhileTheOrderCostsNoMoreThanItsMaximum(int priceOfPens, int cost) => Bdd.Scenario()
        .Rule(ProductIsAddedOnlyIfTheOrderThenCostsNoMoreThanItsMaximum).On(_order)
        .Given("an order that may cost at most 1500 PLN, with ten boxes of paper", () => _order.Add(TenBoxesOfPaper))
        .When($"five boxes of pens are added, and the order then costs {cost} PLN at the current prices of 1000 PLN for the paper and {priceOfPens} PLN for the pens",
            FiveBoxesOfPens, OfferFor(QuoteFor(TenBoxesOfPaper, 1000), QuoteFor(FiveBoxesOfPens, priceOfPens)), ZlotyRate)
        .Then("the order has ten boxes of paper and five boxes of pens",
            _order.ProductAmounts.SequenceEqual([TenBoxesOfPaper, FiveBoxesOfPens]));

    [Fact]
    public Task ProductIsNotAddedWhenTheOrderWouldCostMoreThanItsMaximum() => Bdd.Scenario()
        .Rule(ProductIsAddedOnlyIfTheOrderThenCostsNoMoreThanItsMaximum).On(_order)
        .Given("an order that may cost at most 1500 PLN, with ten boxes of paper", () => _order.Add(TenBoxesOfPaper))
        .When("five boxes of pens are added, and the order would then cost 1600 PLN at current prices",
            FiveBoxesOfPens, OfferFor(QuoteFor(TenBoxesOfPaper, 1000), QuoteFor(FiveBoxesOfPens, 600)), ZlotyRate)
        .ThenThrows<DomainError>("adding the pens is refused")
        .And("the order still has only ten boxes of paper", _order.ProductAmounts.SequenceEqual([TenBoxesOfPaper]));

    [Fact]
    public Task ConfirmedPricesCountInsteadOfCurrentOnes() => Bdd.Scenario()
        .Rule(ProductIsAddedOnlyIfTheOrderThenCostsNoMoreThanItsMaximum).On(_order)
        .Given("an order that may cost at most 1500 PLN, with ten boxes of paper", () => _order.Add(TenBoxesOfPaper))
        .And("the client confirmed 900 PLN for the paper, valid until tomorrow",
            () => _order.ConfirmPrices(BetterOffer, ZlotyRate, new AllowAnyPriceChanges(), Today, Tomorrow))
        .When("five boxes of pens are added, at current prices of 1000 PLN for the paper and 600 PLN for the pens",
            FiveBoxesOfPens, OfferFor(QuoteFor(TenBoxesOfPaper, 1000), QuoteFor(FiveBoxesOfPens, 600)), ZlotyRate)
        .Then("the pens are added, as the order costs 1500 PLN with the confirmed price of the paper",
            _order.ProductAmounts.SequenceEqual([TenBoxesOfPaper, FiveBoxesOfPens]));

    [Fact]
    public Task MoreOfAProductIsCountedAtTheCurrentPrice() => Bdd.Scenario()
        .Rule(ProductIsAddedOnlyIfTheOrderThenCostsNoMoreThanItsMaximum).On(_order)
        .Given("an order that may cost at most 1500 PLN, with ten boxes of paper", () => _order.Add(TenBoxesOfPaper))
        .And("the client confirmed 900 PLN for the paper, valid until tomorrow",
            () => _order.ConfirmPrices(BetterOffer, ZlotyRate, new AllowAnyPriceChanges(), Today, Tomorrow))
        .When("six more boxes of paper are added, at the current price of 1600 PLN for sixteen boxes",
            Boxes(Paper, 6), OfferFor(Boxes(Paper, 16), 1600), ZlotyRate)
        .ThenThrows<DomainError>("adding the paper is refused, as the confirmed price no longer holds for sixteen boxes");

    [Fact]
    public Task PricesUpToTheMaximumAreConfirmed() => Bdd.Scenario()
        .Rule(PricesAreConfirmedOnlyIfTheOrderThenCostsNoMoreThanItsMaximum).On(_order)
        .Given("an order that may cost at most 1500 PLN, with ten boxes of paper and five boxes of pens",
            () => { _order.Add(TenBoxesOfPaper); _order.Add(FiveBoxesOfPens); })
        .When("the client confirms 1000 PLN for the paper and 500 PLN for the pens, valid until tomorrow",
            OfferFor(QuoteFor(TenBoxesOfPaper, 1000), QuoteFor(FiveBoxesOfPens, 500)), ZlotyRate, new AllowAnyPriceChanges(), Today, Tomorrow)
        .Then("the order can be placed", () => _order.Place(Today));

    [Fact]
    public Task PricesAboveTheMaximumAreRefused() => Bdd.Scenario()
        .Rule(PricesAreConfirmedOnlyIfTheOrderThenCostsNoMoreThanItsMaximum).On(_order)
        .Given("an order that may cost at most 1500 PLN, with ten boxes of paper and five boxes of pens",
            () => { _order.Add(TenBoxesOfPaper); _order.Add(FiveBoxesOfPens); })
        .When("the client confirms 1000 PLN for the paper and 600 PLN for the pens, valid until tomorrow",
            OfferFor(QuoteFor(TenBoxesOfPaper, 1000), QuoteFor(FiveBoxesOfPens, 600)), ZlotyRate, new AllowAnyPriceChanges(), Today, Tomorrow)
        .ThenThrows<DomainError>("the confirmation is refused");

    [Fact]
    public Task PricesConfirmedEarlierCountToo() => Bdd.Scenario()
        .Rule(PricesAreConfirmedOnlyIfTheOrderThenCostsNoMoreThanItsMaximum).On(_order)
        .Given("an order that may cost at most 1500 PLN, with ten boxes of paper and five boxes of pens",
            () => { _order.Add(TenBoxesOfPaper); _order.Add(FiveBoxesOfPens); })
        .And("the client confirmed 1000 PLN for the paper, valid until tomorrow",
            () => _order.ConfirmPrices(StandardOffer, ZlotyRate, new AllowAnyPriceChanges(), Today, Tomorrow))
        .When("the client confirms 600 PLN for the pens, valid until tomorrow",
            OfferFor(FiveBoxesOfPens, 600), ZlotyRate, new AllowAnyPriceChanges(), Today, Tomorrow)
        .ThenThrows<DomainError>("the confirmation is refused, as the order would cost 1600 PLN");

    [Fact]
    public Task PricesInEurosAreComparedWithTheMaximumAtTheExchangeRate() => Bdd.Scenario()
        .Rule(PricesAreConfirmedOnlyIfTheOrderThenCostsNoMoreThanItsMaximum).On(_order)
        .Given("an order that may cost at most 1500 PLN, with ten boxes of paper", () => _order.Add(TenBoxesOfPaper))
        .When("the client confirms 400 EUR for the paper, valid until tomorrow, when 1 EUR costs 4 PLN",
            EuroOfferFor(TenBoxesOfPaper, 400), EuroRate, new AllowAnyPriceChanges(), Today, Tomorrow)
        .ThenThrows<DomainError>("the confirmation is refused, as 400 EUR is 1600 PLN");

    [Fact]
    public Task PricesInEurosWithinTheMaximumAreConfirmed() => Bdd.Scenario()
        .Rule(PricesAreConfirmedOnlyIfTheOrderThenCostsNoMoreThanItsMaximum).On(_order)
        .Given("an order that may cost at most 1500 PLN, with ten boxes of paper", () => _order.Add(TenBoxesOfPaper))
        .When("the client confirms 300 EUR for the paper, valid until tomorrow, when 1 EUR costs 4 PLN",
            EuroOfferFor(TenBoxesOfPaper, 300), EuroRate, new AllowAnyPriceChanges(), Today, Tomorrow)
        .Then("the paper is agreed at 300 EUR, which is 1200 PLN",
            _order.Items is [{ PriceAgreement: Order.TemporaryAgreement { Price: { Value: 300, Currency: Currency.EUR } } }]);

    [Fact]
    public Task OrderInEurosIsNotPlacedWhenTheEuroGrewAboveTheMaximum() => Bdd.Scenario()
        .Rule(OrderIsPlacedOnlyIfItCostsNoMoreThanItsMaximum).On(_order)
        .Given("an order that may cost at most 1500 PLN, with ten boxes of paper", () => _order.Add(TenBoxesOfPaper))
        .And("the client confirmed 370 EUR for the paper, valid until tomorrow, when 1 EUR cost 4 PLN",
            () => _order.ConfirmPrices(EuroOfferFor(TenBoxesOfPaper, 370), EuroRate, new AllowAnyPriceChanges(), Today, Tomorrow))
        .When("the client places the order when 1 EUR costs 5 PLN", Today, new ExchangeRate(Currency.EUR, 5))
        .ThenThrows<DomainError>("placing the order is refused, as 370 EUR is now 1850 PLN")
        .And("the order is not placed", !_order.IsPlaced);
}
