using MyCompany.ECommerce.Sales.Clients;
using MyCompany.ECommerce.Sales.Commons;
using MyCompany.ECommerce.Sales.Products;
using MyCompany.ECommerce.Sales.Specs.OnlineOrdering;
using MyCompany.ECommerce.Sales.WholesaleOrdering;
using NoesisVision.BddToolkit;
using NoesisVision.TechToolkit.Application;
using Xunit;
using static MyCompany.ECommerce.Sales.Specs.Support.Sample;
using Online = MyCompany.ECommerce.Sales.OnlineOrdering;

namespace MyCompany.ECommerce.Sales.Specs.WholesaleOrdering;

public abstract class OnlineOrderInWholesaleOrdering(Driver driver)
{
    private static readonly Rule<AddToOrder, AddedToOrder> ProductsAreAddedOnlyToAWholesaleOrder =
        Bdd.Rule(RuleKind.Validation).For(WholesaleOrderingServiceBehaviors.AddProductToWholesaleOrder);

    private static readonly Rule<GetOffer, OfferCalculated> OfferIsCalculatedOnlyForAWholesaleOrder =
        Bdd.Rule(RuleKind.Validation).For(WholesaleOrderingServiceBehaviors.CalculateOffer);

    private static readonly Rule<ConfirmOffer, OfferConfirmed> OfferIsConfirmedOnlyForAWholesaleOrder =
        Bdd.Rule(RuleKind.Validation).For(WholesaleOrderingServiceBehaviors.ConfirmOffer);

    private static readonly Rule<PlaceOrder, OrderPlaced> OnlyAWholesaleOrderIsPlacedAsWholesale =
        Bdd.Rule(RuleKind.Validation).For(WholesaleOrderingServiceBehaviors.PlaceWholesaleOrder);

    [Fact]
    public Task OnlineOrderIsNotFoundWhenAProductIsAdded() => Bdd.Scenario()
        .Rule(ProductsAreAddedOnlyToAWholesaleOrder).Via(driver, TestContext.Current.CancellationToken)
        .Given("a cart with two units of paper, priced for a client",
            OnlineOrderingServiceBehaviors.PriceCart,
            new Online.PriceCart(ClientId.New(), Currency.PLN, [new Online.CartItemDto(Paper, 2)]),
            out var cart)
        .And("an online order for the cart",
            OnlineOrderingServiceBehaviors.PlaceOnlineOrder,
            new Online.PlaceOrder(cart.ClientId, cart.Currency, cart.Quotes, Invoicing),
            out var orderPlaced)
        .When("the sales representative adds ten boxes of pens to the online order as a wholesale one",
            new AddToOrder(orderPlaced.OrderId, Pens, 10, AmountUnit.Box))
        .ThenThrows<NotFoundException>("the order is not found")
        .And("the online order still has only the paper of the cart",
            OnlineOrderingServiceBehaviors.GetOnlineOrder, new Online.GetOrder(orderPlaced.OrderId), out var shown)
        .And("its quotes are those of the cart", shown.Quotes.SequenceEqual(cart.Quotes));

    [Fact]
    public Task OnlineOrderIsNotFoundWhenAnOfferIsCalculated() => Bdd.Scenario()
        .Rule(OfferIsCalculatedOnlyForAWholesaleOrder).Via(driver, TestContext.Current.CancellationToken)
        .Given("a cart with two units of paper, priced for a client",
            OnlineOrderingServiceBehaviors.PriceCart,
            new Online.PriceCart(ClientId.New(), Currency.PLN, [new Online.CartItemDto(Paper, 2)]),
            out var cart)
        .And("an online order for the cart",
            OnlineOrderingServiceBehaviors.PlaceOnlineOrder,
            new Online.PlaceOrder(cart.ClientId, cart.Currency, cart.Quotes, Invoicing),
            out var orderPlaced)
        .When("the client asks for an offer for the online order as a wholesale one",
            new GetOffer(orderPlaced.OrderId, Currency.PLN))
        .ThenThrows<NotFoundException>("the order is not found");

    [Fact]
    public Task OnlineOrderIsNotFoundWhenAnOfferIsConfirmed() => Bdd.Scenario()
        .Rule(OfferIsConfirmedOnlyForAWholesaleOrder).Via(driver, TestContext.Current.CancellationToken)
        .Given("a cart with two units of paper, priced for a client",
            OnlineOrderingServiceBehaviors.PriceCart,
            new Online.PriceCart(ClientId.New(), Currency.PLN, [new Online.CartItemDto(Paper, 2)]),
            out var cart)
        .And("an online order for the cart",
            OnlineOrderingServiceBehaviors.PlaceOnlineOrder,
            new Online.PlaceOrder(cart.ClientId, cart.Currency, cart.Quotes, Invoicing),
            out var orderPlaced)
        .When("the client confirms the prices of the cart for the online order as a wholesale one",
            new ConfirmOffer(
                orderPlaced.OrderId,
                cart.Currency,
                [.. cart.Quotes.Select(quote => new QuoteDto(quote.ProductId, quote.Amount, AmountUnit.Unit, quote.Price))]))
        .ThenThrows<NotFoundException>("the order is not found");

    [Fact]
    public Task OnlineOrderIsNotFoundWhenItIsPlaced() => Bdd.Scenario()
        .Rule(OnlyAWholesaleOrderIsPlacedAsWholesale).Via(driver, TestContext.Current.CancellationToken)
        .Given("a cart with two units of paper, priced for a client",
            OnlineOrderingServiceBehaviors.PriceCart,
            new Online.PriceCart(ClientId.New(), Currency.PLN, [new Online.CartItemDto(Paper, 2)]),
            out var cart)
        .And("an online order for the cart",
            OnlineOrderingServiceBehaviors.PlaceOnlineOrder,
            new Online.PlaceOrder(cart.ClientId, cart.Currency, cart.Quotes, Invoicing),
            out var orderPlaced)
        .When("the client places the online order as a wholesale one", new PlaceOrder(orderPlaced.OrderId))
        .ThenThrows<NotFoundException>("the order is not found");
}
