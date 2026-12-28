using MyCompany.ECommerce.Sales.Clients;
using MyCompany.ECommerce.Sales.Commons;
using MyCompany.ECommerce.Sales.ExchangeRates;
using MyCompany.ECommerce.Sales.Orders;
using MyCompany.ECommerce.Sales.Orders.PriceChanges;
using MyCompany.ECommerce.Sales.Pricing;
using MyCompany.ECommerce.Sales.Products;
using MyCompany.ECommerce.Sales.SalesChannels;
using MyCompany.ECommerce.Sales.Specs.Support;
using NoesisVision.BddToolkit;
using NoesisVision.TechToolkit;
using Xunit;
using static MyCompany.ECommerce.Sales.Specs.Support.Sample;

namespace MyCompany.ECommerce.Sales.Specs.Orders;

using AddProductRule = Rule<
    (ProductAmount, ClientId, SalesChannel, CalculatePrices, ExchangeRateProvider),
    IReadOnlyList<Order.StateChanged>>;
using ConfirmPricesRule = Rule<
    (Offer, ExchangeRate, PriceChangesPolicy, DateTime, DateTime),
    IReadOnlyList<Order.StateChanged>>;
using PlaceRule = Rule<
    (DateTime, ExchangeRateProvider),
    IReadOnlyList<Order.StateChanged>>;

/// <summary>Risk Management gives each wholesale order the most it may cost when the order is created.</summary>
public class MaximumTotalCost
{
    private static readonly AddProductRule ProductIsAddedOnlyIfTheOrderThenCostsNoMoreThanItsMaximum =
        Bdd.Rule(RuleKind.Validation).For(OrderBehaviors.AddProduct);

    private static readonly ConfirmPricesRule PricesAreConfirmedOnlyIfTheOrderThenCostsNoMoreThanItsMaximum =
        Bdd.Rule(RuleKind.Validation).For(OrderBehaviors.ConfirmPrices);

    private static readonly PlaceRule OrderIsPlacedOnlyIfItCostsNoMoreThanItsMaximum =
        Bdd.Rule(RuleKind.Validation).For(OrderBehaviors.Place);

    private readonly Order _order = OrderUpTo(Pln(1500));
    private readonly SamplePriceList _priceList = new();
    private readonly SampleExchangeRates _exchangeRates = new();
    private readonly CalculatePrices _prices;

    public MaximumTotalCost() => _prices = PricesFrom(_priceList, _exchangeRates);

    [Theory]
    [InlineData(250, 1250)]
    [InlineData(500, 1500)]
    public Task ProductIsAddedWhileTheOrderCostsNoMoreThanItsMaximum(int priceOfPens, int cost) => Bdd.Scenario()
        .Rule(ProductIsAddedOnlyIfTheOrderThenCostsNoMoreThanItsMaximum).On(_order)
        .Given("an order that may cost at most 1500 PLN, with ten boxes of paper", () => _order.Add(TenBoxesOfPaper))
        .And($"the current prices are 1000 PLN for ten boxes of paper and {priceOfPens} PLN for five boxes of pens",
            () => { _priceList.Set(BoxOf(Paper), Pln(100)); _priceList.Set(BoxOf(Pens), Pln(priceOfPens / 5m)); })
        .When($"five boxes of pens are added, and the order then costs {cost} PLN at the current prices",
            FiveBoxesOfPens, AClient, SalesChannel.Wholesale, _prices, _exchangeRates, out var stateChanges)
        .Then("the pens are added", stateChanges.Are(new Order.ProductAdded(FiveBoxesOfPens)));

    [Fact]
    public Task ProductIsNotAddedWhenTheOrderWouldCostMoreThanItsMaximum() => Bdd.Scenario()
        .Rule(ProductIsAddedOnlyIfTheOrderThenCostsNoMoreThanItsMaximum).On(_order)
        .Given("an order that may cost at most 1500 PLN, with ten boxes of paper", () => _order.Add(TenBoxesOfPaper))
        .And("the current prices are 1000 PLN for ten boxes of paper and 600 PLN for five boxes of pens",
            () => { _priceList.Set(BoxOf(Paper), Pln(100)); _priceList.Set(BoxOf(Pens), Pln(120)); })
        .When("five boxes of pens are added, and the order would then cost 1600 PLN at the current prices",
            FiveBoxesOfPens, AClient, SalesChannel.Wholesale, _prices, _exchangeRates)
        .ThenThrows<DomainError>("adding the pens is refused")
        .And("the pens are not added", !_order.NewStateChanges.Contains(new Order.ProductAdded(FiveBoxesOfPens)));

    [Fact]
    public Task ConfirmedPricesCountInsteadOfCurrentOnes() => Bdd.Scenario()
        .Rule(ProductIsAddedOnlyIfTheOrderThenCostsNoMoreThanItsMaximum).On(_order)
        .Given("an order that may cost at most 1500 PLN, with ten boxes of paper", () => _order.Add(TenBoxesOfPaper))
        .And("the client confirmed 900 PLN for the paper, valid until tomorrow",
            () => _order.ConfirmPrices(BetterOffer, ZlotyRate, new AllowAnyPriceChanges(), Today, Tomorrow))
        .And("the current prices are 1000 PLN for ten boxes of paper and 600 PLN for five boxes of pens",
            () => { _priceList.Set(BoxOf(Paper), Pln(100)); _priceList.Set(BoxOf(Pens), Pln(120)); })
        .When("five boxes of pens are added to the order",
            FiveBoxesOfPens, AClient, SalesChannel.Wholesale, _prices, _exchangeRates, out var stateChanges)
        .Then("the pens are added, as the order costs 1500 PLN with the confirmed price of the paper",
            stateChanges.Are(new Order.ProductAdded(FiveBoxesOfPens)));

    [Fact]
    public Task MoreOfAProductIsCountedAtTheCurrentPrice() => Bdd.Scenario()
        .Rule(ProductIsAddedOnlyIfTheOrderThenCostsNoMoreThanItsMaximum).On(_order)
        .Given("an order that may cost at most 1500 PLN, with ten boxes of paper", () => _order.Add(TenBoxesOfPaper))
        .And("the client confirmed 900 PLN for the paper, valid until tomorrow",
            () => _order.ConfirmPrices(BetterOffer, ZlotyRate, new AllowAnyPriceChanges(), Today, Tomorrow))
        .And("the current price of a box of paper is 100 PLN", () => _priceList.Set(BoxOf(Paper), Pln(100)))
        .When("six more boxes of paper are added, at the current price of 1600 PLN for sixteen boxes",
            Boxes(Paper, 6), AClient, SalesChannel.Wholesale, _prices, _exchangeRates)
        .ThenThrows<DomainError>("adding the paper is refused, as the confirmed price no longer holds for sixteen boxes");

    [Fact]
    public Task PricesUpToTheMaximumAreConfirmed() => Bdd.Scenario()
        .Rule(PricesAreConfirmedOnlyIfTheOrderThenCostsNoMoreThanItsMaximum).On(_order)
        .Given("an order that may cost at most 1500 PLN, with ten boxes of paper and five boxes of pens",
            async () => { await _order.Add(TenBoxesOfPaper); await _order.Add(FiveBoxesOfPens); })
        .When("the client confirms 1000 PLN for the paper and 500 PLN for the pens, valid until tomorrow",
            OfferFor(QuoteFor(TenBoxesOfPaper, 1000), QuoteFor(FiveBoxesOfPens, 500)),
            ZlotyRate, new AllowAnyPriceChanges(), Today, Tomorrow,
            out var stateChanges)
        .Then("the paper is agreed at 1000 PLN and the pens at 500 PLN",
            stateChanges.Are(PriceAgreed(BoxOf(Paper), Pln(1000), Tomorrow), PriceAgreed(BoxOf(Pens), Pln(500), Tomorrow)));

    [Fact]
    public Task PricesAboveTheMaximumAreRefused() => Bdd.Scenario()
        .Rule(PricesAreConfirmedOnlyIfTheOrderThenCostsNoMoreThanItsMaximum).On(_order)
        .Given("an order that may cost at most 1500 PLN, with ten boxes of paper and five boxes of pens",
            async () => { await _order.Add(TenBoxesOfPaper); await _order.Add(FiveBoxesOfPens); })
        .When("the client confirms 1000 PLN for the paper and 600 PLN for the pens, valid until tomorrow",
            OfferFor(QuoteFor(TenBoxesOfPaper, 1000), QuoteFor(FiveBoxesOfPens, 600)),
            ZlotyRate, new AllowAnyPriceChanges(), Today, Tomorrow)
        .ThenThrows<DomainError>("the confirmation is refused");

    [Fact]
    public Task PricesConfirmedEarlierCountToo() => Bdd.Scenario()
        .Rule(PricesAreConfirmedOnlyIfTheOrderThenCostsNoMoreThanItsMaximum).On(_order)
        .Given("an order that may cost at most 1500 PLN, with ten boxes of paper and five boxes of pens",
            async () => { await _order.Add(TenBoxesOfPaper); await _order.Add(FiveBoxesOfPens); })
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
            EuroOfferFor(TenBoxesOfPaper, 300), EuroRate, new AllowAnyPriceChanges(), Today, Tomorrow, out var stateChanges)
        .Then("the paper is agreed at 300 EUR, which is 1200 PLN",
            stateChanges.Are(PriceAgreed(BoxOf(Paper), Eur(300), Tomorrow)));

    [Fact]
    public Task OrderInEurosIsNotPlacedWhenTheEuroGrewAboveTheMaximum() => Bdd.Scenario()
        .Rule(OrderIsPlacedOnlyIfItCostsNoMoreThanItsMaximum).On(_order)
        .Given("an order that may cost at most 1500 PLN, with ten boxes of paper", () => _order.Add(TenBoxesOfPaper))
        .And("the client confirmed 370 EUR for the paper, valid until tomorrow, when 1 EUR cost 4 PLN",
            () => _order.ConfirmPrices(EuroOfferFor(TenBoxesOfPaper, 370), EuroRate, new AllowAnyPriceChanges(), Today, Tomorrow))
        .And("1 EUR now costs 5 PLN", () => _exchangeRates.Set(Currency.EUR, 5))
        .When("the client places the order", Today, _exchangeRates)
        .ThenThrows<DomainError>("placing the order is refused, as 370 EUR is now 1850 PLN")
        .And("the order is not placed", !_order.WasPlaced());
}
