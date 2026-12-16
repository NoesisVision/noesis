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

public class Discounting
{
    private static readonly Rule<(ClientId, SalesChannel, ProductAmount, Currency), Quote> InWholesaleTheBiggerOfTheClientDiscountAndTheProductDiscountApplies =
        Bdd.Rule(RuleKind.Computation).For(CalculatePricesBehaviors.CalculatePrice);

    private static readonly Rule<(ClientId, SalesChannel, ProductAmount, Currency), Quote> InOnlineSalesOnlyProductDiscountsApply =
        Bdd.Rule(RuleKind.Computation).For(CalculatePricesBehaviors.CalculatePrice);

    private static readonly Rule<(ClientId, SalesChannel, ProductAmount, Currency), Quote> ClientDiscountOnAProductReplacesTheGeneralClientDiscount =
        Bdd.Rule(RuleKind.Computation).For(CalculatePricesBehaviors.CalculatePrice);

    private static readonly Rule<(ClientId, SalesChannel, ProductAmount, Currency), Quote> DiscountInMoneyIsTakenOffThePriceOfTheWholeAmount =
        Bdd.Rule(RuleKind.Computation).For(CalculatePricesBehaviors.CalculatePrice);

    private static readonly Rule<(ClientId, SalesChannel, ProductAmount, Currency), Quote> DiscountCanMakeAProductFreeButItsPriceNeverGoesBelowZero =
        Bdd.Rule(RuleKind.Computation).For(CalculatePricesBehaviors.CalculatePrice);

    private static readonly ClientId TheClient = ClientId.New();

    private readonly SamplePriceList _priceList = new();
    private readonly SampleDiscounts _discounts = new();
    private readonly CalculatePrices _prices;

    public Discounting() => _prices = new CalculatePrices(_priceList, new OfferModifiers(_discounts, new SampleSpecialOffers()), new SampleExchangeRates());

    [Theory]
    [InlineData(10, 20, 800)]
    [InlineData(30, 20, 700)]
    [InlineData(10, 10, 900)]
    public Task TheBiggerDiscountApplies(int clientDiscount, int productDiscount, int price) => Bdd.Scenario()
        .Rule(InWholesaleTheBiggerOfTheClientDiscountAndTheProductDiscountApplies).On(_prices)
        .Given("a box of paper costs 100 PLN in the price list", () => _priceList.Set(BoxOf(Paper), Pln(100)))
        .And($"the client has a client discount of {clientDiscount}%", () => _discounts.GiveClient(new Percentage(clientDiscount)))
        .And($"boxes of paper have a product discount of {productDiscount}%",
            () => _discounts.Give(new Percentage(productDiscount), BoxOf(Paper)))
        .When("the client asks for the wholesale price of ten boxes of paper",
            TheClient, SalesChannel.Wholesale, TenBoxesOfPaper, Currency.PLN, out var quote)
        .Then($"the price is {price} PLN", quote.Price == Pln(price));

    [Fact]
    public Task ClientDiscountDoesNotApplyOnline() => Bdd.Scenario()
        .Rule(InOnlineSalesOnlyProductDiscountsApply).On(_prices)
        .Given("a unit of paper costs 10 PLN in the price list", () => _priceList.Set(UnitOf(Paper), Pln(10)))
        .And("the client has a client discount of 30%", () => _discounts.GiveClient(new Percentage(30)))
        .When("the client asks for the online price of ten units of paper",
            TheClient, SalesChannel.OnlineSale, Units(Paper, 10), Currency.PLN, out var quote)
        .Then("the price is 100 PLN", quote.Price == Pln(100));

    [Fact]
    public Task ProductDiscountAppliesOnline() => Bdd.Scenario()
        .Rule(InOnlineSalesOnlyProductDiscountsApply).On(_prices)
        .Given("a unit of paper costs 10 PLN in the price list", () => _priceList.Set(UnitOf(Paper), Pln(10)))
        .And("the client has a client discount of 30%", () => _discounts.GiveClient(new Percentage(30)))
        .And("units of paper have a product discount of 10%", () => _discounts.Give(new Percentage(10), UnitOf(Paper)))
        .When("the client asks for the online price of ten units of paper",
            TheClient, SalesChannel.OnlineSale, Units(Paper, 10), Currency.PLN, out var quote)
        .Then("the price is 90 PLN", quote.Price == Pln(90));

    [Theory]
    [InlineData(5, 950)]
    [InlineData(20, 800)]
    public Task ClientDiscountOnPaperIsUsedForPaper(int discountOnPaper, int price) => Bdd.Scenario()
        .Rule(ClientDiscountOnAProductReplacesTheGeneralClientDiscount).On(_prices)
        .Given("a box of paper costs 100 PLN in the price list", () => _priceList.Set(BoxOf(Paper), Pln(100)))
        .And("the client has a general client discount of 10%", () => _discounts.GiveClient(new Percentage(10)))
        .And($"a client discount of {discountOnPaper}% on boxes of paper, in place of the general one",
            () => _discounts.GiveClient(new Percentage(discountOnPaper), BoxOf(Paper)))
        .When("the client asks for the wholesale price of ten boxes of paper",
            TheClient, SalesChannel.Wholesale, TenBoxesOfPaper, Currency.PLN, out var quote)
        .Then($"the price is {price} PLN", quote.Price == Pln(price));

    [Fact]
    public Task DiscountOf50PlnIsTakenOffTenBoxesTogether() => Bdd.Scenario()
        .Rule(DiscountInMoneyIsTakenOffThePriceOfTheWholeAmount).On(_prices)
        .Given("a box of paper costs 100 PLN in the price list", () => _priceList.Set(BoxOf(Paper), Pln(100)))
        .And("boxes of paper have a product discount of 50 PLN", () => _discounts.Give(Pln(50), BoxOf(Paper)))
        .When("the client asks for the wholesale price of ten boxes of paper",
            TheClient, SalesChannel.Wholesale, TenBoxesOfPaper, Currency.PLN, out var quote)
        .Then("the price is 950 PLN, not 500 PLN", quote.Price == Pln(950));

    [Fact]
    public Task DiscountBiggerThanThePriceMakesTheProductFree() => Bdd.Scenario()
        .Rule(DiscountCanMakeAProductFreeButItsPriceNeverGoesBelowZero).On(_prices)
        .Given("a box of paper costs 100 PLN in the price list", () => _priceList.Set(BoxOf(Paper), Pln(100)))
        .And("boxes of paper have a product discount of 1500 PLN", () => _discounts.Give(Pln(1500), BoxOf(Paper)))
        .When("the client asks for the wholesale price of ten boxes of paper",
            TheClient, SalesChannel.Wholesale, TenBoxesOfPaper, Currency.PLN, out var quote)
        .Then("the price is 0 PLN", quote.Price == Pln(0));
}
