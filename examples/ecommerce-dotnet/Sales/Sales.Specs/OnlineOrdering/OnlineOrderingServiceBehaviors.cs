using MyCompany.ECommerce.Sales.OnlineOrdering;

namespace MyCompany.ECommerce.Sales.Specs.OnlineOrdering;

internal static class OnlineOrderingServiceBehaviors
{
    public static readonly Behavior<GetCartPrices, CartPrices> PriceCart =
        Bdd.Behavior(OnlineOrderingService.PriceCart);

    public static readonly Behavior<PlaceOrder, OrderPlaced> PlaceOnlineOrder =
        Bdd.Behavior(OnlineOrderingService.PlaceOnlineOrder);

    public static readonly Behavior<GetOrder, OrderDetails> GetOnlineOrder =
        Bdd.Behavior(OnlineOrderingService.GetOnlineOrder);
}
