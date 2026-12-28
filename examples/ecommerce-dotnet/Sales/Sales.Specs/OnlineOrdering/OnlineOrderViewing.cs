using MyCompany.ECommerce.Sales.Clients;
using MyCompany.ECommerce.Sales.Commons;
using MyCompany.ECommerce.Sales.OnlineOrdering;
using MyCompany.ECommerce.Sales.Orders;
using MyCompany.ECommerce.Sales.Products;
using MyCompany.ECommerce.Sales.Specs.WholesaleOrdering;
using NoesisVision.BddToolkit;
using NoesisVision.TechToolkit.Application;
using Xunit;
using static MyCompany.ECommerce.Sales.Specs.Support.Sample;
using Wholesale = MyCompany.ECommerce.Sales.WholesaleOrdering;

namespace MyCompany.ECommerce.Sales.Specs.OnlineOrdering;

public abstract class OnlineOrderViewing(Driver driver)
{
    private static readonly Rule<GetOrder, OrderDetails> OnlyAnExistingOnlineOrderIsShown =
        Bdd.Rule(RuleKind.Validation).For(OnlineOrderingServiceBehaviors.GetOnlineOrder);

    private static readonly Rule<GetOrder, OrderDetails> OnlyAnOnlineOrderIsShownAsOnline =
        Bdd.Rule(RuleKind.Validation).For(OnlineOrderingServiceBehaviors.GetOnlineOrder);

    [Fact]
    public Task PlacedOrderIsShown() => Bdd.Scenario()
        .Rule(OnlyAnExistingOnlineOrderIsShown).Via(driver, TestContext.Current.CancellationToken)
        .Given("a cart with two units of paper, priced for a client",
            OnlineOrderingServiceBehaviors.PriceCart, new PriceCart(ClientId.New(), Currency.PLN, [new CartItemDto(Paper, 2)]),
            out var cart)
        .And("an order for the cart", OnlineOrderingServiceBehaviors.PlaceOnlineOrder,
            new PlaceOrder(cart.ClientId, cart.Currency, cart.Quotes, Invoicing), out var orderPlaced)
        .When("the client looks at the order", new GetOrder(orderPlaced.OrderId), out var shown)
        .Then("the order is the client's, at the prices of the cart",
            shown.ClientId == cart.ClientId && shown.Quotes.SequenceEqual(cart.Quotes));

    [Fact]
    public Task OrderNeverPlacedIsNotFound() => Bdd.Scenario()
        .Rule(OnlyAnExistingOnlineOrderIsShown).Via(driver, TestContext.Current.CancellationToken)
        .When("the client looks at an order that was never placed", new GetOrder(OrderId.New()))
        .ThenThrows<NotFoundException>("the order is not found");

    [Fact]
    public Task WholesaleOrderIsNotFoundAmongOnlineOrders() => Bdd.Scenario()
        .Rule(OnlyAnOnlineOrderIsShownAsOnline).Via(driver, TestContext.Current.CancellationToken)
        .Given("a wholesale order of a client",
            WholesaleOrderingServiceBehaviors.CreateWholesaleOrder, new Wholesale.CreateOrder(AClient), out var order)
        .And("ten boxes of paper in it, at no agreed price yet",
            WholesaleOrderingServiceBehaviors.AddProductToWholesaleOrder,
            new Wholesale.AddToOrder(order.OrderId, Paper, 10, AmountUnit.Box))
        .When("the client looks at the wholesale order as an online one", new GetOrder(order.OrderId))
        .ThenThrows<NotFoundException>("the order is not found");
}
