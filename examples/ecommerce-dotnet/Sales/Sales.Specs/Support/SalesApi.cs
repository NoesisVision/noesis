using MyCompany.ECommerce.Sales.Specs.OnlineOrdering;
using MyCompany.ECommerce.Sales.Specs.WholesaleOrdering;
using NoesisVision.BddToolkit;
using NoesisVision.TechToolkit;

namespace MyCompany.ECommerce.Sales.Specs.Support;

/// <summary>
/// The endpoints of the application as the specs see them, beside the ones Program maps: the
/// request each behavior becomes, and the refusal of the domain problem details name.
/// </summary>
internal static class SalesApi
{
    public static ApiDriver DriverOf(HttpClient http) => new ApiDriver(http)
        .Map(WholesaleOrderingServiceBehaviors.CreateWholesaleOrder, command => Post("/wholesale/orders", command))
        .Map(WholesaleOrderingServiceBehaviors.AddProductToWholesaleOrder, command => Post("/wholesale/orders/items", command))
        .Map(WholesaleOrderingServiceBehaviors.CalculateOffer, query => new HttpRequestMessage(HttpMethod.Get,
            $"/wholesale/orders/{query.OrderId}/offer?currencyCode={query.CurrencyCode}"))
        .Map(WholesaleOrderingServiceBehaviors.CalculateQuickQuote, query => new HttpRequestMessage(HttpMethod.Get,
            $"/wholesale/quick-quotes?clientId={query.ClientId}&productId={query.ProductId}&amount={query.Amount}" +
            $"&unitCode={query.UnitCode}&currencyCode={query.CurrencyCode}"))
        .Map(WholesaleOrderingServiceBehaviors.ConfirmOffer, command => Post("/wholesale/orders/offer-confirmations", command))
        .Map(WholesaleOrderingServiceBehaviors.PlaceWholesaleOrder, command => Post("/wholesale/orders/placements", command))
        .Map(OnlineOrderingServiceBehaviors.PriceCart, command => Post("/online/cart-pricings", command))
        .Map(OnlineOrderingServiceBehaviors.PlaceOnlineOrder, command => Post("/online/orders", command))
        .Refusal(nameof(DomainError), _ => new DomainError());

    private static HttpRequestMessage Post<TBody>(string path, TBody body) =>
        new(HttpMethod.Post, path) { Content = JsonContent.Create(body) };
}
