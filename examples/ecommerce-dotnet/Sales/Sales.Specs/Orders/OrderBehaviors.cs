using NoesisVision.BddToolkit;
using MyCompany.ECommerce.Sales.Orders;
using MyCompany.ECommerce.Sales.Orders.PriceChanges;
using MyCompany.ECommerce.Sales.Pricing;

namespace MyCompany.ECommerce.Sales.Specs.Orders;

/// <summary>
/// The behaviors of the <see cref="Order"/> aggregate that specs name. A behavior of a building
/// block is a lambda that makes one call on its first parameter, the block.
/// </summary>
public static class OrderBehaviors
{
    public static readonly Behavior<(Offer, PriceChangesPolicy), Nothing> ConfirmPrices =
        Bdd.Behavior((Order order, Offer offer, PriceChangesPolicy policy) => order.ConfirmPrices(offer, policy));
}
