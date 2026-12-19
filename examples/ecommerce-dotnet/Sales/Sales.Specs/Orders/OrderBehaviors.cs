using NoesisVision.BddToolkit;
using MyCompany.ECommerce.Sales.Clients;
using MyCompany.ECommerce.Sales.ExchangeRates;
using MyCompany.ECommerce.Sales.Orders;
using MyCompany.ECommerce.Sales.Orders.PriceChanges;
using MyCompany.ECommerce.Sales.Pricing;
using MyCompany.ECommerce.Sales.Products;
using MyCompany.ECommerce.Sales.SalesChannels;

namespace MyCompany.ECommerce.Sales.Specs.Orders;

/// <summary>
/// The behaviors of the <see cref="Order"/> aggregate that specs name. A behavior of a building
/// block is a lambda that makes one call on its first parameter, the block.
/// </summary>
public static class OrderBehaviors
{
    public static readonly Behavior<(ProductAmount, ClientId, SalesChannel, CalculatePrices, ExchangeRateProvider), IReadOnlyList<Order.StateChanged>> AddProduct =
        Bdd.Behavior((Order order, ProductAmount productAmount, ClientId clientId, SalesChannel salesChannel, CalculatePrices calculatePrices, ExchangeRateProvider exchangeRates) =>
            order.Add(productAmount, clientId, salesChannel, calculatePrices, exchangeRates));

    public static readonly Behavior<(Offer, ExchangeRate, PriceChangesPolicy, DateTime, DateTime), IReadOnlyList<Order.StateChanged>> ConfirmPrices =
        Bdd.Behavior((Order order, Offer offer, ExchangeRate exchangeRate, PriceChangesPolicy policy, DateTime now, DateTime validUntil) =>
            order.ConfirmPrices(offer, exchangeRate, policy, now, validUntil));

    public static readonly Behavior<(DateTime, ExchangeRateProvider), IReadOnlyList<Order.StateChanged>> Place =
        Bdd.Behavior((Order order, DateTime now, ExchangeRateProvider exchangeRates) => order.Place(now, exchangeRates));
}
