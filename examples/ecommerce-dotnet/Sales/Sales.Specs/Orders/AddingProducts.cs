using MyCompany.ECommerce.Sales.Clients;
using MyCompany.ECommerce.Sales.ExchangeRates;
using MyCompany.ECommerce.Sales.Orders;
using MyCompany.ECommerce.Sales.Orders.PriceChanges;
using MyCompany.ECommerce.Sales.Pricing;
using MyCompany.ECommerce.Sales.Products;
using MyCompany.ECommerce.Sales.SalesChannels;
using NoesisVision.BddToolkit;
using NoesisVision.TechToolkit;
using Xunit;
using static MyCompany.ECommerce.Sales.Specs.Support.Sample;

namespace MyCompany.ECommerce.Sales.Specs.Orders;

public class AddingProducts
{
    private static readonly Rule<(ProductAmount, ClientId, SalesChannel, CalculatePrices, ExchangeRateProvider), IReadOnlyList<Order.StateChanged>> ProductsCanNotBeAddedToPlacedOrder =
        Bdd.Rule(RuleKind.Validation).For(OrderBehaviors.AddProduct);

    private static readonly Rule<(ProductAmount, ClientId, SalesChannel, CalculatePrices, ExchangeRateProvider), IReadOnlyList<Order.StateChanged>> AmountsOfTheSameProductInTheSameUnitAddUp =
        Bdd.Rule(RuleKind.StateChange).For(OrderBehaviors.AddProduct);

    private static readonly Rule<(ProductAmount, ClientId, SalesChannel, CalculatePrices, ExchangeRateProvider), IReadOnlyList<Order.StateChanged>> MoreOfAProductInTheSameUnitNeedsItsPriceConfirmedAgain =
        Bdd.Rule(RuleKind.StateChange).For(OrderBehaviors.AddProduct);

    private readonly Order _order = OrderWith();

    [Fact]
    public Task ProductsCanBeAddedBeforeOrderIsPlaced() => Bdd.Scenario()
        .Rule(ProductsCanNotBeAddedToPlacedOrder).On(_order)
        .Given("an order with ten boxes of paper", () => _order.Add(TenBoxesOfPaper))
        .When("five boxes of pens are added to the order",
            FiveBoxesOfPens, AClient, SalesChannel.Wholesale, FreePrices, RoundExchangeRates, out var stateChanges)
        .Then("the pens are added", stateChanges.Are(new Order.ProductAdded(FiveBoxesOfPens)));

    [Fact]
    public Task ProductsCanNotBeAddedAfterOrderIsPlaced() => Bdd.Scenario()
        .Rule(ProductsCanNotBeAddedToPlacedOrder).On(_order)
        .Given("an order with ten boxes of paper", () => _order.Add(TenBoxesOfPaper))
        .And("the client confirmed 1000 PLN for the paper, valid until tomorrow",
            () => _order.ConfirmPrices(StandardOffer, ZlotyRate, new AllowAnyPriceChanges(), Today, Tomorrow))
        .And("the order was placed", () => _order.Place(Today))
        .When("five boxes of pens are added to the order",
            FiveBoxesOfPens, AClient, SalesChannel.Wholesale, FreePrices, RoundExchangeRates)
        .ThenThrows<DomainError>("adding the pens is refused")
        .And("the pens are not added", !_order.NewStateChanges.Contains(new Order.ProductAdded(FiveBoxesOfPens)));

    [Fact]
    public Task FiveMoreBoxesOfPaperMakeFifteenBoxes() => Bdd.Scenario()
        .Rule(AmountsOfTheSameProductInTheSameUnitAddUp).On(_order)
        .Given("an order with ten boxes of paper", () => _order.Add(TenBoxesOfPaper))
        .When("five more boxes of paper are added to the order",
            Boxes(Paper, 5), AClient, SalesChannel.Wholesale, FreePrices, RoundExchangeRates, out var stateChanges)
        .Then("the ten boxes of paper grow by five", stateChanges.Are(new Order.ProductAmountIncreased(Boxes(Paper, 5))));

    [Fact]
    public Task APalletOfPaperIsKeptApartFromTheBoxes() => Bdd.Scenario()
        .Rule(AmountsOfTheSameProductInTheSameUnitAddUp).On(_order)
        .Given("an order with ten boxes of paper", () => _order.Add(TenBoxesOfPaper))
        .When("a pallet of paper is added to the order",
            Pallets(Paper, 1), AClient, SalesChannel.Wholesale, FreePrices, RoundExchangeRates, out var stateChanges)
        .Then("a pallet of paper is added apart from the boxes", stateChanges.Are(new Order.ProductAdded(Pallets(Paper, 1))));

    [Fact]
    public Task PriceOfPaperIsNoLongerConfirmedWhenMoreBoxesAreAdded() => Bdd.Scenario()
        .Rule(MoreOfAProductInTheSameUnitNeedsItsPriceConfirmedAgain).On(_order)
        .Given("an order with ten boxes of paper", () => _order.Add(TenBoxesOfPaper))
        .And("the client confirmed 1000 PLN for the paper, valid until tomorrow",
            () => _order.ConfirmPrices(StandardOffer, ZlotyRate, new AllowAnyPriceChanges(), Today, Tomorrow))
        .When("five more boxes of paper are added to the order",
            Boxes(Paper, 5), AClient, SalesChannel.Wholesale, FreePrices, RoundExchangeRates, out var stateChanges)
        .Then("the paper grows by five boxes, and its price is no longer agreed",
            stateChanges.Are(
                new Order.ProductAmountIncreased(Boxes(Paper, 5)),
                new Order.PriceAgreementSet(BoxOf(Paper), new Order.NoAgreement())));

    [Fact]
    public Task OtherProductsKeepTheirConfirmedPrices() => Bdd.Scenario()
        .Rule(MoreOfAProductInTheSameUnitNeedsItsPriceConfirmedAgain).On(_order)
        .Given("an order with ten boxes of paper and five boxes of pens",
            async () => { await _order.Add(TenBoxesOfPaper); await _order.Add(FiveBoxesOfPens); })
        .And("the client confirmed 1000 PLN for the paper and 250 PLN for the pens, valid until tomorrow",
            () => _order.ConfirmPrices(PaperAndPensOffer, ZlotyRate, new AllowAnyPriceChanges(), Today, Tomorrow))
        .When("five more boxes of paper are added to the order",
            Boxes(Paper, 5), AClient, SalesChannel.Wholesale, FreePrices, RoundExchangeRates, out var stateChanges)
        .Then("only the price of the paper is no longer agreed, so the pens stay agreed at 250 PLN",
            stateChanges.Are(
                new Order.ProductAmountIncreased(Boxes(Paper, 5)),
                new Order.PriceAgreementSet(BoxOf(Paper), new Order.NoAgreement())));
}
