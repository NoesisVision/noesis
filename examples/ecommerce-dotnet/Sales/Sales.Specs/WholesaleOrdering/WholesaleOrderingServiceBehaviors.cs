using MyCompany.ECommerce.Sales.WholesaleOrdering;

namespace MyCompany.ECommerce.Sales.Specs.WholesaleOrdering;

internal static class WholesaleOrderingServiceBehaviors
{
    public static readonly Behavior<CreateOrder, OrderCreated> CreateWholesaleOrder =
        Bdd.Behavior(WholesaleOrderingService.CreateWholesaleOrder);

    public static readonly Behavior<AddToOrder, AddedToOrder> AddProductToWholesaleOrder =
        Bdd.Behavior(WholesaleOrderingService.AddProductToWholesaleOrder);

    public static readonly Behavior<GetOrder, OrderDetails> GetWholesaleOrder =
        Bdd.Behavior(WholesaleOrderingService.GetWholesaleOrder);

    public static readonly Behavior<GetOffer, OfferCalculated> CalculateOffer =
        Bdd.Behavior(WholesaleOrderingService.CalculateOffer);

    public static readonly Behavior<GetQuickQuote, QuickQuoteCalculated> CalculateQuickQuote =
        Bdd.Behavior(WholesaleOrderingService.CalculateQuickQuote);

    public static readonly Behavior<ConfirmOffer, OfferConfirmed> ConfirmOffer =
        Bdd.Behavior(WholesaleOrderingService.ConfirmOffer);

    public static readonly Behavior<PlaceOrder, OrderPlaced> PlaceWholesaleOrder =
        Bdd.Behavior(WholesaleOrderingService.PlaceWholesaleOrder);
}
