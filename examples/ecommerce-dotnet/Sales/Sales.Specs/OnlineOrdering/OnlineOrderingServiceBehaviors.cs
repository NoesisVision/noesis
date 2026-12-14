using NoesisVision.BddToolkit;
using MyCompany.ECommerce.Sales.OnlineOrdering;

namespace MyCompany.ECommerce.Sales.Specs.OnlineOrdering;

/// <summary>The behaviors of online ordering that specs name: the use cases of <see cref="OnlineOrderingService"/>.</summary>
public static class OnlineOrderingServiceBehaviors
{
    public static readonly Behavior<PriceCart, CartPriced> PriceCart =
        Bdd.Behavior(OnlineOrderingService.PriceCart);

    public static readonly Behavior<PlaceOrder, OrderPlaced> PlaceOnlineOrder =
        Bdd.Behavior(OnlineOrderingService.PlaceOnlineOrder);
}
