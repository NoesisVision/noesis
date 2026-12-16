using MyCompany.ECommerce.Sales.Clients;
using MyCompany.ECommerce.Sales.OnlineOrdering;
using MyCompany.ECommerce.Sales.Specs.Support;
using NoesisVision.BddToolkit;
using NoesisVision.TechToolkit;
using Xunit;
using static MyCompany.ECommerce.Sales.Specs.Support.Sample;

namespace MyCompany.ECommerce.Sales.Specs.OnlineOrdering;

/// <summary>The price list of the application: a single unit of every product costs 10 PLN, and a box 100 PLN.</summary>
public sealed class CartPricing(SalesAtApplicationServiceLevel sales) : IClassFixture<SalesAtApplicationServiceLevel>
{
    private static readonly Rule<PriceCart, CartPriced> OnlineProductsAreSoldOnlyInSingleUnits =
        Bdd.Rule(RuleKind.Configuration).For(OnlineOrderingServiceBehaviors.PriceCart);

    private static readonly Rule<PriceCart, CartPriced> ZeroOrNegativeAmountsInACartAreRefused =
        Bdd.Rule(RuleKind.Validation).For(OnlineOrderingServiceBehaviors.PriceCart);

    private static readonly Rule<PriceCart, CartPriced> EmptyCartIsNotPriced =
        Bdd.Rule(RuleKind.Validation).For(OnlineOrderingServiceBehaviors.PriceCart);

    [Fact]
    public Task TwoUnitsOfPaperArePricedAsSingleUnits() => Bdd.Scenario()
        .Rule(OnlineProductsAreSoldOnlyInSingleUnits).Via(sales.Driver, TestContext.Current.CancellationToken)
        .When("the client prices a cart with two units of paper",
            new PriceCart(ClientId.New().Value, "PLN", [new CartItemDto(Paper.Value, 2)]), out var cart)
        .Then("two single units of paper cost 20 PLN", cart.Quotes is [{ Amount: 2, Price: 20 }]);

    [Theory]
    [InlineData(0)]
    [InlineData(-1)]
    public Task CartWithZeroOrNegativeAmountOfPaperIsNotPriced(int amount) => Bdd.Scenario()
        .Rule(ZeroOrNegativeAmountsInACartAreRefused).Via(sales.Driver, TestContext.Current.CancellationToken)
        .When($"the client prices a cart with {amount} units of paper",
            new PriceCart(ClientId.New().Value, "PLN", [new CartItemDto(Paper.Value, amount)]))
        .ThenThrows<DomainError>("pricing the cart is refused");

    [Fact]
    public Task CartWithoutProductsIsNotPriced() => Bdd.Scenario()
        .Rule(EmptyCartIsNotPriced).Via(sales.Driver, TestContext.Current.CancellationToken)
        .When("the client prices an empty cart", new PriceCart(ClientId.New().Value, "PLN", []))
        .ThenThrows<DomainError>("pricing the cart is refused");
}
