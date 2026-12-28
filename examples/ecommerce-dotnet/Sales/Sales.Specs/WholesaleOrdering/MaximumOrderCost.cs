using MyCompany.ECommerce.Sales.Clients;
using MyCompany.ECommerce.Sales.Commons;
using MyCompany.ECommerce.Sales.Products;
using MyCompany.ECommerce.Sales.Specs.Support;
using MyCompany.ECommerce.Sales.WholesaleOrdering;
using NoesisVision.BddToolkit;
using NoesisVision.TechToolkit;
using Xunit;
using static MyCompany.ECommerce.Sales.Specs.Support.Sample;

namespace MyCompany.ECommerce.Sales.Specs.WholesaleOrdering;

/// <summary>The price list of the application: a box of any product costs 100 PLN.</summary>
public sealed class MaximumOrderCost(SalesAtApplicationServiceLevel sales) : IClassFixture<SalesAtApplicationServiceLevel>
{
    private static readonly Rule<AddToOrder, AddedToOrder> ProductIsAddedOnlyIfTheOrderThenCostsNoMoreThanRiskManagementAllows =
        Bdd.Rule(RuleKind.Validation).For(WholesaleOrderingServiceBehaviors.AddProductToWholesaleOrder);

    private static readonly ClientId ClientWithAnOrderOfAtMost1500Pln = ClientId.New();
    private static readonly ClientId ClientWithAnOrderOfAtMost1600Pln = ClientId.New();

    [Fact]
    public Task PensAreAddedWhenTheOrderThenCostsTheMaximum() => Bdd.Scenario()
        .Rule(ProductIsAddedOnlyIfTheOrderThenCostsNoMoreThanRiskManagementAllows)
        .Via(sales.Driver, TestContext.Current.CancellationToken)
        .Given("Risk Management allows the client orders of at most 1600 PLN",
            RiskManagementBehaviors.AllowOrdersUpTo, ClientWithAnOrderOfAtMost1600Pln, Pln(1600))
        .And("an order of the client",
            WholesaleOrderingServiceBehaviors.CreateWholesaleOrder,
            new CreateOrder(ClientWithAnOrderOfAtMost1600Pln), out var order)
        .And("ten boxes of paper in it, for 1000 PLN",
            WholesaleOrderingServiceBehaviors.AddProductToWholesaleOrder,
            new AddToOrder(order.OrderId, Paper, 10, AmountUnit.Box))
        .When("the sales representative adds six boxes of pens, for 600 PLN",
            new AddToOrder(order.OrderId, Pens, 6, AmountUnit.Box), out var added)
        .Then("the pens are added", added is { Amount: 6, Unit: AmountUnit.Box });

    [Fact]
    public Task PensAreNotAddedWhenTheOrderWouldThenCostMoreThanTheMaximum() => Bdd.Scenario()
        .Rule(ProductIsAddedOnlyIfTheOrderThenCostsNoMoreThanRiskManagementAllows)
        .Via(sales.Driver, TestContext.Current.CancellationToken)
        .Given("Risk Management allows the client orders of at most 1500 PLN",
            RiskManagementBehaviors.AllowOrdersUpTo, ClientWithAnOrderOfAtMost1500Pln, Pln(1500))
        .And("an order of the client",
            WholesaleOrderingServiceBehaviors.CreateWholesaleOrder,
            new CreateOrder(ClientWithAnOrderOfAtMost1500Pln), out var order)
        .And("ten boxes of paper in it, for 1000 PLN",
            WholesaleOrderingServiceBehaviors.AddProductToWholesaleOrder,
            new AddToOrder(order.OrderId, Paper, 10, AmountUnit.Box))
        .When("the sales representative adds six boxes of pens, for 600 PLN",
            new AddToOrder(order.OrderId, Pens, 6, AmountUnit.Box))
        .ThenThrows<DomainError>("adding the pens is refused, as the order would cost 1600 PLN")
        .And("the client asks for an offer",
            WholesaleOrderingServiceBehaviors.CalculateOffer, new GetOffer(order.OrderId, Currency.PLN), out var offer)
        .And("the offer is only for ten boxes of paper", offer.Quotes is [{ Amount: 10, Unit: AmountUnit.Box }]);
}
