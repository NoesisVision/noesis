using MyCompany.ECommerce.Sales.Clients;
using MyCompany.ECommerce.Sales.ExchangeRates;
using MyCompany.ECommerce.Sales.Specs.Support;
using MyCompany.ECommerce.Sales.Orders;
using MyCompany.ECommerce.Sales.Orders.PriceChanges;
using MyCompany.ECommerce.Sales.Pricing;
using NoesisVision.BddToolkit;
using NoesisVision.TechToolkit;
using Xunit;
using static MyCompany.ECommerce.Sales.Specs.Support.Sample;

namespace MyCompany.ECommerce.Sales.Specs.Orders;

using ConfirmPricesRule = Rule<
    (Offer, ExchangeRate, PriceChangesPolicy, DateTime, DateTime),
    IReadOnlyList<Order.StateChanged>>;

/// <summary>A guarantee VIP clients have and normal clients do not.</summary>
public class PriceGuarantee
{
    private static readonly ConfirmPricesRule VipClientNeverGetsAWorseTotalPriceThanAlreadyConfirmed =
        Bdd.Rule(RuleKind.Validation, "VIP client never gets a worse total price than confirmed while the confirmation is valid")
            .For(OrderBehaviors.ConfirmPrices);

    private static readonly Rule<ClientId, PriceChangesPolicy> OnlyVipClientsHaveThePriceGuarantee =
        Bdd.Rule(RuleKind.Configuration, "Only VIP clients have the price guarantee")
            .For(PriceChangesPoliciesBehaviors.ChoosePriceChangesPolicy);

    private static readonly ClientId TheClient = ClientId.New();
    private static readonly DateTime Noon = Today.AddHours(12);

    private static readonly PriceChangesPolicy ForVipClient = new AllowPriceChangesIfTotalPriceIsNotHigher();
    private static readonly PriceChangesPolicy ForNormalClient = new AllowAnyPriceChanges();

    private readonly Order _order = EmptyOrder();
    private readonly SampleClients _clients = new();
    private readonly PriceChangesPolicies _policies;

    public PriceGuarantee() =>
        _policies = new PriceChangesPolicies(
            new AllowAnyPriceChanges(),
            new AllowPriceChangesIfTotalPriceIsNotHigher(),
            _clients);

    [Fact]
    public Task FirstPricesOfAVipClientAreConfirmed() => Bdd.Scenario()
        .Rule(VipClientNeverGetsAWorseTotalPriceThanAlreadyConfirmed).On(_order)
        .Given("an order of a VIP client with ten boxes of paper", () => _order.Add(TenBoxesOfPaper))
        .When("the client confirms 1000 PLN for the paper, valid until tomorrow",
            StandardOffer, ZlotyRate, ForVipClient, Today, Tomorrow, out var stateChanges)
        .Then("the paper is agreed at 1000 PLN", stateChanges.Are(PriceAgreed(BoxOf(Paper), Pln(1000), Tomorrow)));

    [Theory]
    [InlineData(900)]
    [InlineData(1000)]
    public Task SameOrLowerPricesAreConfirmedForAVipClient(int newPrice) => Bdd.Scenario()
        .Rule(VipClientNeverGetsAWorseTotalPriceThanAlreadyConfirmed).On(_order)
        .Given("an order of a VIP client with ten boxes of paper", () => _order.Add(TenBoxesOfPaper))
        .And("the client confirmed 1000 PLN for the paper, valid until tomorrow",
            () => _order.ConfirmPrices(StandardOffer, ZlotyRate, ForVipClient, Today, Tomorrow))
        .When($"the client confirms {newPrice} PLN for the paper, valid until tomorrow",
            OfferFor(TenBoxesOfPaper, newPrice), ZlotyRate, ForVipClient, Today, Tomorrow, out var stateChanges)
        .Then($"the paper is agreed at {newPrice} PLN", stateChanges.Are(PriceAgreed(BoxOf(Paper), Pln(newPrice), Tomorrow)));

    [Fact]
    public Task HigherPricesAreRefusedForAVipClient() => Bdd.Scenario()
        .Rule(VipClientNeverGetsAWorseTotalPriceThanAlreadyConfirmed).On(_order)
        .Given("an order of a VIP client with ten boxes of paper", () => _order.Add(TenBoxesOfPaper))
        .And("the client confirmed 1000 PLN for the paper, valid until tomorrow",
            () => _order.ConfirmPrices(StandardOffer, ZlotyRate, ForVipClient, Today, Tomorrow))
        .When("the client confirms 1100 PLN for the paper, valid until tomorrow",
            OfferFor(TenBoxesOfPaper, 1100), ZlotyRate, ForVipClient, Today, Tomorrow)
        .ThenThrows<DomainError>("the confirmation is refused")
        .And("the paper is not agreed at 1100 PLN",
            !_order.NewStateChanges.Contains(PriceAgreed(BoxOf(Paper), Pln(1100), Tomorrow)));

    [Fact]
    public Task ForAVipClientOnlyTheTotalPriceCounts() => Bdd.Scenario()
        .Rule(VipClientNeverGetsAWorseTotalPriceThanAlreadyConfirmed).On(_order)
        .Given("an order of a VIP client with ten boxes of paper and five boxes of pens",
            async () => { await _order.Add(TenBoxesOfPaper); await _order.Add(FiveBoxesOfPens); })
        .And("the client confirmed 1000 PLN for the paper and 250 PLN for the pens, 1250 PLN in total, valid until tomorrow",
            () => _order.ConfirmPrices(PaperAndPensOffer, ZlotyRate, ForVipClient, Today, Tomorrow))
        .When("the client confirms 1100 PLN for the paper and 100 PLN for the pens, 1200 PLN in total, valid until tomorrow",
            OfferFor(QuoteFor(TenBoxesOfPaper, 1100), QuoteFor(FiveBoxesOfPens, 100)), ZlotyRate, ForVipClient, Today, Tomorrow,
            out var stateChanges)
        .Then("the paper is agreed at the higher price of 1100 PLN, and the pens at 100 PLN",
            stateChanges.Are(PriceAgreed(BoxOf(Paper), Pln(1100), Tomorrow), PriceAgreed(BoxOf(Pens), Pln(100), Tomorrow)));

    [Fact]
    public Task VipClientCanConfirmHigherPricesOnceTheConfirmedOnesExpired() => Bdd.Scenario()
        .Rule(VipClientNeverGetsAWorseTotalPriceThanAlreadyConfirmed).On(_order)
        .Given("an order of a VIP client with ten boxes of paper", () => _order.Add(TenBoxesOfPaper))
        .And("the client confirmed 1000 PLN for the paper, valid until noon",
            () => _order.ConfirmPrices(StandardOffer, ZlotyRate, ForVipClient, Today, Noon))
        .When("at 13:00 the client confirms 1100 PLN for the paper, valid until tomorrow",
            OfferFor(TenBoxesOfPaper, 1100), ZlotyRate, ForVipClient, Today.AddHours(13), Tomorrow, out var stateChanges)
        .Then("the paper is agreed at 1100 PLN", stateChanges.Are(PriceAgreed(BoxOf(Paper), Pln(1100), Tomorrow)));

    [Fact]
    public Task NormalClientCanConfirmHigherPrices() => Bdd.Scenario()
        .Rule(VipClientNeverGetsAWorseTotalPriceThanAlreadyConfirmed).On(_order)
        .Given("an order of a normal client with ten boxes of paper", () => _order.Add(TenBoxesOfPaper))
        .And("the client confirmed 1000 PLN for the paper, valid until tomorrow",
            () => _order.ConfirmPrices(StandardOffer, ZlotyRate, ForNormalClient, Today, Tomorrow))
        .When("the client confirms 1100 PLN for the paper, valid until tomorrow",
            OfferFor(TenBoxesOfPaper, 1100), ZlotyRate, ForNormalClient, Today, Tomorrow, out var stateChanges)
        .Then("the paper is agreed at 1100 PLN", stateChanges.Are(PriceAgreed(BoxOf(Paper), Pln(1100), Tomorrow)));

    [Fact]
    public Task VipClientCanNotRaiseThePriceOfOneProductAlone() => Bdd.Scenario()
        .Rule(VipClientNeverGetsAWorseTotalPriceThanAlreadyConfirmed).On(_order)
        .Given("an order of a VIP client with ten boxes of paper and five boxes of pens",
            async () => { await _order.Add(TenBoxesOfPaper); await _order.Add(FiveBoxesOfPens); })
        .And("the client confirmed 1000 PLN for the paper and 250 PLN for the pens, 1250 PLN in total, valid until tomorrow",
            () => _order.ConfirmPrices(PaperAndPensOffer, ZlotyRate, ForVipClient, Today, Tomorrow))
        .When("the client confirms 1100 PLN for the paper alone, valid until tomorrow",
            OfferFor(TenBoxesOfPaper, 1100), ZlotyRate, ForVipClient, Today, Tomorrow)
        .ThenThrows<DomainError>("the confirmation is refused, as the order would cost 1350 PLN in total");

    [Fact]
    public Task VipClientHasThePriceGuarantee() => Bdd.Scenario()
        .Rule(OnlyVipClientsHaveThePriceGuarantee).On(_policies)
        .Given("a VIP client", () => _clients.MakeVip(TheClient))
        .When("the price changes allowed for the client are chosen", TheClient, out var policy)
        .Then("the client never gets a worse total price than already confirmed",
            policy is AllowPriceChangesIfTotalPriceIsNotHigher);

    [Fact]
    public Task NormalClientHasNoPriceGuarantee() => Bdd.Scenario()
        .Rule(OnlyVipClientsHaveThePriceGuarantee).On(_policies)
        .When("the price changes allowed for a normal client are chosen", TheClient, out var policy)
        .Then("the client can confirm any new prices", policy is AllowAnyPriceChanges);
}
