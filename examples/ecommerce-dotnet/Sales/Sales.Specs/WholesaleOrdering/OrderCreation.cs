using MyCompany.ECommerce.Sales.Specs.Support;
using MyCompany.ECommerce.Sales.WholesaleOrdering;
using NoesisVision.BddToolkit;
using NoesisVision.TechToolkit.Validation;
using Xunit;
using static MyCompany.ECommerce.Sales.Specs.Support.Sample;

namespace MyCompany.ECommerce.Sales.Specs.WholesaleOrdering;

/// <summary>
/// A refused input, run at more than one level: a use case refuses it before it reaches the domain, and the API
/// refuses it before it reaches the use case, so both levels expect <see cref="InputValidationException"/>.
/// </summary>
public abstract class OrderCreation(Driver driver)
{
    private static readonly Rule<CreateOrder, OrderCreated> OrderIsCreatedOnlyForAClient =
        Bdd.Rule(RuleKind.Validation).For(WholesaleOrderingServiceBehaviors.CreateWholesaleOrder);

    [Fact]
    public Task OrderForAClientIsCreated() => Bdd.Scenario()
        .Rule(OrderIsCreatedOnlyForAClient).Via(driver, TestContext.Current.CancellationToken)
        .When("the sales representative creates an order for a client", new CreateOrder(AClient), out var created)
        .Then("the order is the client's", created.ClientId == AClient);

    [Fact]
    public Task OrderWithoutAClientIsRefused() => Bdd.Scenario()
        .Rule(OrderIsCreatedOnlyForAClient).Via(driver, TestContext.Current.CancellationToken)
        .When("the sales representative creates an order without saying for which client", new CreateOrder())
        .ThenThrows<InputValidationException>("creating the order is refused, for want of the client",
            refusal => refusal.IsOnlyAbout("clientId"));
}
