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

public class AddingProducts
{
    private static readonly Rule<(ProductAmount, Offer, ExchangeRate), Nothing> ProductsCanNotBeAddedToPlacedOrder =
        Bdd.Rule(RuleKind.Validation).For(OrderBehaviors.AddProduct);

    private static readonly Rule<(ProductAmount, Offer, ExchangeRate), Nothing> AmountsOfTheSameProductInTheSameUnitAddUp =
        Bdd.Rule(RuleKind.StateChange).For(OrderBehaviors.AddProduct);

    private static readonly Rule<(ProductAmount, Offer, ExchangeRate), Nothing> MoreOfAProductInTheSameUnitNeedsItsPriceConfirmedAgain =
        Bdd.Rule(RuleKind.StateChange).For(OrderBehaviors.AddProduct);

    private readonly Order _order = OrderWith();

    [Fact]
    public Task ProductsCanBeAddedBeforeOrderIsPlaced() => Bdd.Scenario()
        .Rule(ProductsCanNotBeAddedToPlacedOrder).On(_order)
        .Given("an order with ten boxes of paper", () => _order.Add(TenBoxesOfPaper))
        .When("five boxes of pens are added to the order", FiveBoxesOfPens, NoPricesFor(_order, FiveBoxesOfPens), ZlotyRate)
        .Then("the order has ten boxes of paper and five boxes of pens",
            _order.ProductAmounts.SequenceEqual([TenBoxesOfPaper, FiveBoxesOfPens]));

    [Fact]
    public Task ProductsCanNotBeAddedAfterOrderIsPlaced() => Bdd.Scenario()
        .Rule(ProductsCanNotBeAddedToPlacedOrder).On(_order)
        .Given("an order with ten boxes of paper", () => _order.Add(TenBoxesOfPaper))
        .And("the client confirmed 1000 PLN for the paper, valid until tomorrow",
            () => _order.ConfirmPrices(StandardOffer, ZlotyRate, new AllowAnyPriceChanges(), Today, Tomorrow))
        .And("the order was placed", () => _order.Place(Today))
        .When("five boxes of pens are added to the order", FiveBoxesOfPens, NoPricesFor(_order, FiveBoxesOfPens), ZlotyRate)
        .ThenThrows<DomainError>("adding the pens is refused")
        .And("the order still has only ten boxes of paper", _order.ProductAmounts.SequenceEqual([TenBoxesOfPaper]));

    [Fact]
    public Task FiveMoreBoxesOfPaperMakeFifteenBoxes() => Bdd.Scenario()
        .Rule(AmountsOfTheSameProductInTheSameUnitAddUp).On(_order)
        .Given("an order with ten boxes of paper", () => _order.Add(TenBoxesOfPaper))
        .When("five more boxes of paper are added to the order", Boxes(Paper, 5), NoPricesFor(_order, Boxes(Paper, 5)), ZlotyRate)
        .Then("the order has fifteen boxes of paper", _order.ProductAmounts.SequenceEqual([Boxes(Paper, 15)]));

    [Fact]
    public Task APalletOfPaperIsKeptApartFromTheBoxes() => Bdd.Scenario()
        .Rule(AmountsOfTheSameProductInTheSameUnitAddUp).On(_order)
        .Given("an order with ten boxes of paper", () => _order.Add(TenBoxesOfPaper))
        .When("a pallet of paper is added to the order", Pallets(Paper, 1), NoPricesFor(_order, Pallets(Paper, 1)), ZlotyRate)
        .Then("the order has ten boxes of paper and, apart from them, a pallet of paper",
            _order.ProductAmounts.SequenceEqual([TenBoxesOfPaper, Pallets(Paper, 1)]));

    [Fact]
    public Task PriceOfPaperIsNoLongerConfirmedWhenMoreBoxesAreAdded() => Bdd.Scenario()
        .Rule(MoreOfAProductInTheSameUnitNeedsItsPriceConfirmedAgain).On(_order)
        .Given("an order with ten boxes of paper", () => _order.Add(TenBoxesOfPaper))
        .And("the client confirmed 1000 PLN for the paper, valid until tomorrow",
            () => _order.ConfirmPrices(StandardOffer, ZlotyRate, new AllowAnyPriceChanges(), Today, Tomorrow))
        .When("five more boxes of paper are added to the order", Boxes(Paper, 5), NoPricesFor(_order, Boxes(Paper, 5)), ZlotyRate)
        .Then("the price of the paper is no longer confirmed", _order.Items is [{ PriceAgreement: Order.NoAgreement }]);

    [Fact]
    public Task OtherProductsKeepTheirConfirmedPrices() => Bdd.Scenario()
        .Rule(MoreOfAProductInTheSameUnitNeedsItsPriceConfirmedAgain).On(_order)
        .Given("an order with ten boxes of paper and five boxes of pens",
            () => { _order.Add(TenBoxesOfPaper); _order.Add(FiveBoxesOfPens); })
        .And("the client confirmed 1000 PLN for the paper and 250 PLN for the pens, valid until tomorrow",
            () => _order.ConfirmPrices(PaperAndPensOffer, ZlotyRate, new AllowAnyPriceChanges(), Today, Tomorrow))
        .When("five more boxes of paper are added to the order", Boxes(Paper, 5), NoPricesFor(_order, Boxes(Paper, 5)), ZlotyRate)
        .Then("the pens stay agreed at 250 PLN",
            _order.Items.Single(item => item.ProductAmount.ProductId == Pens).PriceAgreement
                is Order.TemporaryAgreement { Price.Value: 250 });
}
