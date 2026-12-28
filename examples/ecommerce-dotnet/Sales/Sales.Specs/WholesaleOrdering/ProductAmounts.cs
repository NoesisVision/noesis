using MyCompany.ECommerce.Sales.Clients;
using MyCompany.ECommerce.Sales.Products;
using MyCompany.ECommerce.Sales.Specs.Support;
using MyCompany.ECommerce.Sales.WholesaleOrdering;
using NoesisVision.BddToolkit;
using NoesisVision.TechToolkit;
using Xunit;
using static MyCompany.ECommerce.Sales.Specs.Support.Sample;

namespace MyCompany.ECommerce.Sales.Specs.WholesaleOrdering;

public sealed class ProductAmounts(SalesAtApplicationServiceLevel sales) : IClassFixture<SalesAtApplicationServiceLevel>
{
    private static readonly Rule<AddToOrder, AddedToOrder> ZeroOrNegativeAmountsAreRefused =
        Bdd.Rule(RuleKind.Validation).For(WholesaleOrderingServiceBehaviors.AddProductToWholesaleOrder);

    [Fact]
    public Task OneBoxOfPaperIsAdded() => Bdd.Scenario()
        .Rule(ZeroOrNegativeAmountsAreRefused).Via(sales.Driver, TestContext.Current.CancellationToken)
        .Given("an order of a client",
            WholesaleOrderingServiceBehaviors.CreateWholesaleOrder, new CreateOrder(ClientId.New()), out var order)
        .When("the sales representative adds a box of paper to it",
            new AddToOrder(order.OrderId, Paper, 1, AmountUnit.Box), out var added)
        .Then("a box of paper is added", added is { Amount: 1, Unit: AmountUnit.Box });

    [Theory]
    [InlineData(0)]
    [InlineData(-5)]
    public Task ZeroOrNegativeAmountOfBoxesIsRefused(int boxes) => Bdd.Scenario()
        .Rule(ZeroOrNegativeAmountsAreRefused).Via(sales.Driver, TestContext.Current.CancellationToken)
        .Given("an order of a client",
            WholesaleOrderingServiceBehaviors.CreateWholesaleOrder, new CreateOrder(ClientId.New()), out var order)
        .When($"the sales representative adds {boxes} boxes of paper to it",
            new AddToOrder(order.OrderId, Paper, boxes, AmountUnit.Box))
        .ThenThrows<DomainError>("adding the paper is refused");
}
