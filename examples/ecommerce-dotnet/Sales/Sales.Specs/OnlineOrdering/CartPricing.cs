using MyCompany.ECommerce.Sales.Clients;
using MyCompany.ECommerce.Sales.Commons;
using MyCompany.ECommerce.Sales.OnlineOrdering;
using MyCompany.ECommerce.Sales.Specs.Support;
using NoesisVision.TechToolkit.Validation;
using static MyCompany.ECommerce.Sales.Specs.Support.Sample;

namespace MyCompany.ECommerce.Sales.Specs.OnlineOrdering;

/// <summary>The price list of the application: a single unit of every product costs 10 PLN, and a box 100 PLN.</summary>
public abstract class CartPricing(Driver driver)
{
    private static readonly Rule<PriceCart, CartPriced> OnlineProductsAreSoldOnlyInSingleUnits =
        Bdd.Rule(RuleKind.Configuration).For(OnlineOrderingServiceBehaviors.PriceCart);

    private static readonly Rule<PriceCart, CartPriced> ZeroOrNegativeAmountsInACartAreRefused =
        Bdd.Rule(RuleKind.Validation).For(OnlineOrderingServiceBehaviors.PriceCart);

    private static readonly Rule<PriceCart, CartPriced> EmptyCartIsNotPriced =
        Bdd.Rule(RuleKind.Validation).For(OnlineOrderingServiceBehaviors.PriceCart);

    private static readonly Rule<PriceCart, CartPriced> EveryItemOfACartIsAProduct =
        Bdd.Rule(RuleKind.Validation).For(OnlineOrderingServiceBehaviors.PriceCart);

    [Fact]
    public Task TwoUnitsOfPaperArePricedAsSingleUnits() => Bdd.Scenario()
        .Rule(OnlineProductsAreSoldOnlyInSingleUnits).Via(driver, TestContext.Current.CancellationToken)
        .When("the client prices a cart with two units of paper",
            new PriceCart(ClientId.New(), Currency.PLN, [new CartItemDto(Paper, 2)]), out var cart)
        .Then("two single units of paper cost 20 PLN", cart.Quotes is [{ Amount: 2, Price.Value: 20 }]);

    [Theory]
    [InlineData(0)]
    [InlineData(-1)]
    public Task CartWithZeroOrNegativeAmountOfPaperIsNotPriced(int amount) => Bdd.Scenario()
        .Rule(ZeroOrNegativeAmountsInACartAreRefused).Via(driver, TestContext.Current.CancellationToken)
        .When($"the client prices a cart with {amount} units of paper",
            new PriceCart(ClientId.New(), Currency.PLN, [new CartItemDto(Paper, amount)]))
        .ThenThrows<DomainError>("pricing the cart is refused",
            refusal => refusal.Message == "An amount is above zero.");

    [Fact]
    public Task CartWithoutProductsIsNotPriced() => Bdd.Scenario()
        .Rule(EmptyCartIsNotPriced).Via(driver, TestContext.Current.CancellationToken)
        .When("the client prices an empty cart", new PriceCart(ClientId.New(), Currency.PLN, []))
        .ThenThrows<DomainError>("pricing the cart is refused",
            refusal => refusal.Message == "An offer has at least one product.");

    [Fact]
    public Task CartItemWithoutAProductIsRefused() => Bdd.Scenario()
        .Rule(EveryItemOfACartIsAProduct).Via(driver, TestContext.Current.CancellationToken)
        .When("the client prices a cart with two of something it does not name",
            new PriceCart(ClientId.New(), Currency.PLN, [new CartItemDto(ProductId: default, Amount: 2)]))
        .ThenThrows<InputValidationException>("pricing the cart is refused, for want of the product",
            refusal => refusal.IsOnlyAbout("cartItems[0].productId"));
}
