using MyCompany.ECommerce.Sales.Clients;
using MyCompany.ECommerce.Sales.Commons;
using MyCompany.ECommerce.Sales.Pricing;
using MyCompany.ECommerce.Sales.Products;
using MyCompany.ECommerce.Sales.SalesChannels;
using MyCompany.ECommerce.Sales.Specs.Support;
using NoesisVision.BddToolkit;
using NoesisVision.TechToolkit;
using Xunit;
using static MyCompany.ECommerce.Sales.Specs.Support.Sample;

namespace MyCompany.ECommerce.Sales.Specs.Pricing;

/// <summary>Rules about the price before discounts: there are no discounts here.</summary>
public class PriceCalculation
{
    private static readonly Rule<(ClientId, SalesChannel, ProductAmount, Currency), Quote> PriceBeforeDiscountsIsTheBasePriceTimesTheAmount =
        Bdd.Rule(RuleKind.Computation).For(CalculatePricesBehaviors.CalculatePrice);

    private static readonly Rule<(ClientId, SalesChannel, ProductAmount, Currency), Quote> BoxAndPalletOfAProductEachHaveTheirOwnBasePrice =
        Bdd.Rule(RuleKind.Computation).For(CalculatePricesBehaviors.CalculatePrice);

    private static readonly Rule<(ClientId, SalesChannel, ProductAmount, Currency), Quote> ProductWithoutABasePriceIsNotPriced =
        Bdd.Rule(RuleKind.Validation).For(CalculatePricesBehaviors.CalculatePrice);

    private static readonly ClientId TheClient = ClientId.New();

    private readonly SamplePriceList _priceList = new();
    private readonly CalculatePrices _prices;

    public PriceCalculation() => _prices = new CalculatePrices(_priceList, new OfferModifiers(new NoDiscounts(), new SampleSpecialOffers()), new SampleExchangeRates());

    [Fact]
    public Task TenBoxesCostTenTimesTheBasePriceOfABox() => Bdd.Scenario()
        .Rule(PriceBeforeDiscountsIsTheBasePriceTimesTheAmount).On(_prices)
        .Given("a box of paper costs 100 PLN in the price list", () => _priceList.Set(BoxOf(Paper), Pln(100)))
        .When("the client asks for the price of ten boxes of paper",
            TheClient, SalesChannel.Wholesale, TenBoxesOfPaper, Currency.PLN, out var quote)
        .Then("the price is 1000 PLN", quote.Price == Pln(1000));

    [Fact]
    public Task PalletsArePricedFromThePriceOfAPallet() => Bdd.Scenario()
        .Rule(BoxAndPalletOfAProductEachHaveTheirOwnBasePrice).On(_prices)
        .Given("a box of paper costs 100 PLN in the price list", () => _priceList.Set(BoxOf(Paper), Pln(100)))
        .And("a pallet of paper costs 3000 PLN in the price list", () => _priceList.Set(PalletOf(Paper), Pln(3000)))
        .When("the client asks for the price of two pallets of paper",
            TheClient, SalesChannel.Wholesale, Pallets(Paper, 2), Currency.PLN, out var quote)
        .Then("the price is 6000 PLN", quote.Price == Pln(6000));

    [Fact]
    public Task ProductMissingFromThePriceListIsNotPriced() => Bdd.Scenario()
        .Rule(ProductWithoutABasePriceIsNotPriced).On(_prices)
        .Given("a box of paper costs 100 PLN in the price list, but pens are not in it",
            () => _priceList.Set(BoxOf(Paper), Pln(100)))
        .When("the client asks for the price of five boxes of pens",
            TheClient, SalesChannel.Wholesale, FiveBoxesOfPens, Currency.PLN)
        .ThenThrows<DomainError>("pricing is refused");

    [Fact]
    public Task UnitMissingFromThePriceListIsNotPriced() => Bdd.Scenario()
        .Rule(ProductWithoutABasePriceIsNotPriced).On(_prices)
        .Given("a box of paper costs 100 PLN in the price list, but a pallet of paper has no price",
            () => _priceList.Set(BoxOf(Paper), Pln(100)))
        .When("the client asks for the price of a pallet of paper",
            TheClient, SalesChannel.Wholesale, Pallets(Paper, 1), Currency.PLN)
        .ThenThrows<DomainError>("pricing is refused");
}
