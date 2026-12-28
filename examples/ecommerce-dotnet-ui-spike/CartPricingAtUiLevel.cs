using MyCompany.ECommerce.Sales.Clients;
using MyCompany.ECommerce.Sales.Commons;
using MyCompany.ECommerce.Sales.OnlineOrdering;
using MyCompany.ECommerce.Sales.Specs.OnlineOrdering;
using NoesisVision.BddToolkit;
using Xunit;
using static MyCompany.ECommerce.Sales.Specs.Actors;
using static MyCompany.ECommerce.Sales.Specs.Support.Sample;

namespace MyCompany.ECommerce.Sales.UiSpike;

/// <summary>One scenario of online ordering at UI level, the same steps as at the other levels.</summary>
public sealed class CartPricingAtUiLevel(SalesUi ui) : IClassFixture<SalesUi>
{
    private static readonly ManualProcess OnlineOrdering = Bdd.ManualProcess();

    [Fact]
    public Task ClientPricesACart() => Bdd.Scenario()
        .ManualProcess(OnlineOrdering).Via(ui.Driver, TestContext.Current.CancellationToken)
        .When("the client prices a cart with two units of paper",
            Client, OnlineOrderingServiceBehaviors.PriceCart, new PriceCart(ClientId.New(), Currency.PLN, [new CartItemDto(Paper, 2)]),
            out var cart)
        .Then("the cart costs 20 PLN for two units of paper",
            cart.Quotes is [{ Amount: 2, Price: { Value: 20, Currency: Currency.PLN } }]);
}
