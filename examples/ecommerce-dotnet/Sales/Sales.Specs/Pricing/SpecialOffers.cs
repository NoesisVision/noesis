using MyCompany.ECommerce.Sales.Clients;
using MyCompany.ECommerce.Sales.Commons;
using MyCompany.ECommerce.Sales.Pricing;
using MyCompany.ECommerce.Sales.Products;
using MyCompany.ECommerce.Sales.SalesChannels;
using MyCompany.ECommerce.Sales.Specs.Support;
using NoesisVision.BddToolkit;
using Xunit;
using static MyCompany.ECommerce.Sales.Specs.Support.Sample;

namespace MyCompany.ECommerce.Sales.Specs.Pricing;

/// <summary>Special offers in force for everyone, as the business turns them on and off.</summary>
public class SpecialOffers
{
    private static readonly Rule<(ClientId, SalesChannel, ProductAmount, Currency), Quote> WithThreeForTwoTheClientPaysForTwoOfEveryThree =
        Bdd.Rule(RuleKind.Computation).For(CalculatePricesBehaviors.CalculatePrice);

    private static readonly Rule<(ClientId, SalesChannel, ProductAmount, Currency), Quote> WithEverySecondBoxForHalfPriceEverySecondBoxCostsHalf =
        Bdd.Rule(RuleKind.Computation).For(CalculatePricesBehaviors.CalculatePrice);

    private static readonly Rule<(ClientId, SalesChannel, ProductAmount, Currency), Quote> SpecialOfferReplacesDiscounts =
        Bdd.Rule(RuleKind.Computation).For(CalculatePricesBehaviors.CalculatePrice);

    private static readonly Rule<(ClientId, SalesChannel, ProductAmount, Currency), Quote> WhenBothSpecialOffersAreInForceOnlyThreeForTwoApplies =
        Bdd.Rule(RuleKind.Computation).For(CalculatePricesBehaviors.CalculatePrice);

    private static readonly ClientId TheClient = ClientId.New();

    private readonly SamplePriceList _priceList = new();
    private readonly SampleDiscounts _discounts = new();
    private readonly SampleSpecialOffers _specialOffers = new();
    private readonly CalculatePrices _prices;

    public SpecialOffers() =>
        _prices = new CalculatePrices(_priceList, new OfferModifiers(_discounts, _specialOffers), new SampleExchangeRates());

    [Theory]
    [InlineData(2, 200)]
    [InlineData(3, 200)]
    [InlineData(10, 700)]
    public Task ThreeBoxesForThePriceOfTwo(int boxes, int price) => Bdd.Scenario()
        .Rule(WithThreeForTwoTheClientPaysForTwoOfEveryThree).On(_prices)
        .Given("a box of paper costs 100 PLN in the price list", () => _priceList.Set(BoxOf(Paper), Pln(100)))
        .And("three for two is in force", () => _specialOffers.ThreeForTwo = true)
        .When($"the client asks for the price of {boxes} boxes of paper",
            TheClient, SalesChannel.Wholesale, Boxes(Paper, boxes), Currency.PLN, out var quote)
        .Then($"the price is {price} PLN", quote.Price == Pln(price));

    [Fact]
    public Task ThreePalletsForThePriceOfTwo() => Bdd.Scenario()
        .Rule(WithThreeForTwoTheClientPaysForTwoOfEveryThree).On(_prices)
        .Given("a pallet of paper costs 3000 PLN in the price list", () => _priceList.Set(PalletOf(Paper), Pln(3000)))
        .And("three for two is in force", () => _specialOffers.ThreeForTwo = true)
        .When("the client asks for the price of three pallets of paper",
            TheClient, SalesChannel.Wholesale, Pallets(Paper, 3), Currency.PLN, out var quote)
        .Then("the price is 6000 PLN", quote.Price == Pln(6000));

    [Theory]
    [InlineData(1, 100)]
    [InlineData(2, 150)]
    [InlineData(3, 250)]
    [InlineData(10, 750)]
    public Task SecondBoxForHalfPrice(int boxes, int price) => Bdd.Scenario()
        .Rule(WithEverySecondBoxForHalfPriceEverySecondBoxCostsHalf).On(_prices)
        .Given("a box of paper costs 100 PLN in the price list", () => _priceList.Set(BoxOf(Paper), Pln(100)))
        .And("every second box for half price is in force", () => _specialOffers.EverySecondBoxForHalfPrice = true)
        .When($"the client asks for the price of {boxes} boxes of paper",
            TheClient, SalesChannel.Wholesale, Boxes(Paper, boxes), Currency.PLN, out var quote)
        .Then($"the price is {price} PLN", quote.Price == Pln(price));

    [Fact]
    public Task PalletsAreNotHalfPriced() => Bdd.Scenario()
        .Rule(WithEverySecondBoxForHalfPriceEverySecondBoxCostsHalf).On(_prices)
        .Given("a pallet of paper costs 3000 PLN in the price list", () => _priceList.Set(PalletOf(Paper), Pln(3000)))
        .And("every second box for half price is in force", () => _specialOffers.EverySecondBoxForHalfPrice = true)
        .When("the client asks for the price of two pallets of paper",
            TheClient, SalesChannel.Wholesale, Pallets(Paper, 2), Currency.PLN, out var quote)
        .Then("the price is 6000 PLN", quote.Price == Pln(6000));

    [Fact]
    public Task ClientDiscountDoesNotApplyWithThreeForTwo() => Bdd.Scenario()
        .Rule(SpecialOfferReplacesDiscounts).On(_prices)
        .Given("a box of paper costs 100 PLN in the price list", () => _priceList.Set(BoxOf(Paper), Pln(100)))
        .And("the client has a client discount of 30%", () => _discounts.GiveClient(new Percentage(30)))
        .And("three for two is in force", () => _specialOffers.ThreeForTwo = true)
        .When("the client asks for the wholesale price of ten boxes of paper",
            TheClient, SalesChannel.Wholesale, TenBoxesOfPaper, Currency.PLN, out var quote)
        .Then("the price is 700 PLN, for seven boxes, with no discount", quote.Price == Pln(700));

    [Fact]
    public Task BothSpecialOffersInForce() => Bdd.Scenario()
        .Rule(WhenBothSpecialOffersAreInForceOnlyThreeForTwoApplies).On(_prices)
        .Given("a box of paper costs 100 PLN in the price list", () => _priceList.Set(BoxOf(Paper), Pln(100)))
        .And("three for two and every second box for half price are both in force",
            () => { _specialOffers.ThreeForTwo = true; _specialOffers.EverySecondBoxForHalfPrice = true; })
        .When("the client asks for the price of ten boxes of paper",
            TheClient, SalesChannel.Wholesale, TenBoxesOfPaper, Currency.PLN, out var quote)
        .Then("the price is 700 PLN, by three for two alone", quote.Price == Pln(700));
}
