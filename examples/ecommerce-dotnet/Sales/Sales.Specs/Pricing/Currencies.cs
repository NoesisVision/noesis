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

public class Currencies
{
    private static readonly Rule<(ClientId, SalesChannel, ProductAmount, Currency), Quote> PricesInOtherCurrenciesAreConvertedFromZlotysAtTheExchangeRate =
        Bdd.Rule(RuleKind.Computation).For(CalculatePricesBehaviors.CalculatePrice);

    private static readonly ClientId TheClient = ClientId.New();

    private readonly SamplePriceList _priceList = new();
    private readonly SampleExchangeRates _exchangeRates = new();
    private readonly CalculatePrices _prices;

    public Currencies() =>
        _prices = new CalculatePrices(_priceList, new OfferModifiers(new NoDiscounts(), new SampleSpecialOffers()), _exchangeRates);

    [Fact]
    public Task PriceInEurosIsThePriceInZlotysDividedByTheExchangeRate() => Bdd.Scenario()
        .Rule(PricesInOtherCurrenciesAreConvertedFromZlotysAtTheExchangeRate).On(_prices)
        .Given("a box of paper costs 100 PLN in the price list", () => _priceList.Set(BoxOf(Paper), Pln(100)))
        .And("1 EUR costs 4 PLN", () => _exchangeRates.Set(Currency.EUR, 4))
        .When("the client asks for the price of ten boxes of paper in euros",
            TheClient, SalesChannel.Wholesale, TenBoxesOfPaper, Currency.EUR, out var quote)
        .Then("the price is 250 EUR", quote.Price == Eur(250));
}
