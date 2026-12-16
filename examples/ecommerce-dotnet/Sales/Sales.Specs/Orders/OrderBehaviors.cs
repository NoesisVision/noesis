using NoesisVision.BddToolkit;
using MyCompany.ECommerce.Sales.ExchangeRates;
using MyCompany.ECommerce.Sales.Orders;
using MyCompany.ECommerce.Sales.Orders.PriceChanges;
using MyCompany.ECommerce.Sales.Pricing;
using MyCompany.ECommerce.Sales.Products;

namespace MyCompany.ECommerce.Sales.Specs.Orders;

/// <summary>
/// The behaviors of the <see cref="Order"/> aggregate that specs name. A behavior of a building
/// block is a lambda that makes one call on its first parameter, the block.
/// </summary>
public static class OrderBehaviors
{
    public static readonly Behavior<(ProductAmount, Offer, ExchangeRate), Nothing> AddProduct =
        Bdd.Behavior((Order order, ProductAmount productAmount, Offer currentPrices, ExchangeRate exchangeRate) =>
            order.Add(productAmount, currentPrices, exchangeRate));

    public static readonly Behavior<(Offer, ExchangeRate, PriceChangesPolicy, DateTime, DateTime), Nothing> ConfirmPrices =
        Bdd.Behavior((Order order, Offer offer, ExchangeRate exchangeRate, PriceChangesPolicy policy, DateTime now, DateTime validUntil) =>
            order.ConfirmPrices(offer, exchangeRate, policy, now, validUntil));

    public static readonly Behavior<(DateTime, ExchangeRate), Nothing> Place =
        Bdd.Behavior((Order order, DateTime now, ExchangeRate exchangeRate) => order.Place(now, exchangeRate));
}
