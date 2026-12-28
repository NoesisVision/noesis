using MyCompany.ECommerce.Sales.Clients;
using MyCompany.ECommerce.Sales.Commons;
using MyCompany.ECommerce.Sales.Orders;
using MyCompany.ECommerce.Sales.Products;
using MyCompany.ECommerce.Sales.Specs.OnlineOrdering;
using MyCompany.ECommerce.Sales.WholesaleOrdering;
using NoesisVision.BddToolkit;
using NoesisVision.TechToolkit.Application;
using Xunit;
using static MyCompany.ECommerce.Sales.Specs.Support.Sample;
using Online = MyCompany.ECommerce.Sales.OnlineOrdering;

namespace MyCompany.ECommerce.Sales.Specs.WholesaleOrdering;

public abstract class OrderViewing(Driver driver)
{
    private static readonly Rule<GetOrder, OrderDetails> OnlyAnExistingOrderIsShown =
        Bdd.Rule(RuleKind.Validation).For(WholesaleOrderingServiceBehaviors.GetWholesaleOrder);

    private static readonly Rule<GetOrder, OrderDetails> OnlyAWholesaleOrderIsShownAsWholesale =
        Bdd.Rule(RuleKind.Validation).For(WholesaleOrderingServiceBehaviors.GetWholesaleOrder);

    [Fact]
    public Task CreatedOrderIsShown() => Bdd.Scenario()
        .Rule(OnlyAnExistingOrderIsShown).Via(driver, TestContext.Current.CancellationToken)
        .Given("an order of a client",
            WholesaleOrderingServiceBehaviors.CreateWholesaleOrder, new CreateOrder(AClient), out var order)
        .And("ten boxes of paper in it",
            WholesaleOrderingServiceBehaviors.AddProductToWholesaleOrder,
            new AddToOrder(order.OrderId, Paper, 10, AmountUnit.Box))
        .When("the sales representative looks at the order", new GetOrder(order.OrderId), out var shown)
        .Then("the order of the client is not placed, and has ten boxes of paper without an agreed price",
            shown.OrderId == order.OrderId && shown.ClientId == AClient && shown is
            {
                IsPlaced: false,
                Items: [{ Amount: 10, Unit: AmountUnit.Box, AgreedPrice: null }]
            });

    [Fact]
    public Task OrderNeverCreatedIsNotFound() => Bdd.Scenario()
        .Rule(OnlyAnExistingOrderIsShown).Via(driver, TestContext.Current.CancellationToken)
        .When("the sales representative looks at an order that was never created", new GetOrder(OrderId.New()))
        .ThenThrows<NotFoundException>("the order is not found");

    [Fact]
    public Task OnlineOrderIsNotFoundAmongWholesaleOrders() => Bdd.Scenario()
        .Rule(OnlyAWholesaleOrderIsShownAsWholesale).Via(driver, TestContext.Current.CancellationToken)
        .Given("a cart with two units of paper, priced for a client",
            OnlineOrderingServiceBehaviors.PriceCart,
            new Online.PriceCart(ClientId.New(), Currency.PLN, [new Online.CartItemDto(Paper, 2)]),
            out var cart)
        .And("an online order for the cart",
            OnlineOrderingServiceBehaviors.PlaceOnlineOrder,
            new Online.PlaceOrder(cart.ClientId, cart.Currency, cart.Quotes, Invoicing),
            out var orderPlaced)
        .When("the sales representative looks at the online order as a wholesale one", new GetOrder(orderPlaced.OrderId))
        .ThenThrows<NotFoundException>("the order is not found");
}
