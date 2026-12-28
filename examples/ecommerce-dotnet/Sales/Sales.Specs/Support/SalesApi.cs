using MyCompany.ECommerce.Sales.Specs.OnlineOrdering;
using MyCompany.ECommerce.Sales.Specs.WholesaleOrdering;
using NoesisVision.BddToolkit;
using NoesisVision.TechToolkit;
using NoesisVision.TechToolkit.Application;
using NoesisVision.TechToolkit.Validation;

namespace MyCompany.ECommerce.Sales.Specs.Support;

/// <summary>
/// The endpoints that the in-adapters map, as the specs see them: the request each behavior becomes, and the
/// exception that a refusal of the domain, a refused input and an order that does not exist become again.
/// </summary>
internal static class SalesApi
{
    public static ApiDriver DriverOf(HttpClient http) => new ApiDriver(http, SalesJson.Options)
        .Map(WholesaleOrderingServiceBehaviors.CreateWholesaleOrder, command => Post("/api/wholesale/orders/v1", command))
        .Map(WholesaleOrderingServiceBehaviors.GetWholesaleOrder, query => Get($"/api/wholesale/orders/{query.OrderId.Value}/v1"))
        .Map(
            WholesaleOrderingServiceBehaviors.AddProductToWholesaleOrder,
            command => Post("/api/wholesale/orders/items/v1", command))
        .Map(WholesaleOrderingServiceBehaviors.CalculateOffer, query => Get(
            $"/api/wholesale/orders/{query.OrderId.Value}/offer/v1?currency={query.Currency}"))
        .Map(WholesaleOrderingServiceBehaviors.CalculateQuickQuote, query => Get(
            $"/api/wholesale/quick-quotes/v1?clientId={query.ClientId.Value}&productId={query.ProductId.Value}" +
            $"&amount={query.Amount}&unit={query.Unit}&currency={query.Currency}"))
        .Map(
            WholesaleOrderingServiceBehaviors.ConfirmOffer,
            command => Post("/api/wholesale/orders/offer-confirmations/v1", command))
        .Map(
            WholesaleOrderingServiceBehaviors.PlaceWholesaleOrder,
            command => Post("/api/wholesale/orders/placements/v1", command))
        .Map(OnlineOrderingServiceBehaviors.PriceCart, command => Post("/api/online/cart-pricings/v1", command))
        .Map(OnlineOrderingServiceBehaviors.PlaceOnlineOrder, command => Post("/api/online/orders/v1", command))
        .Map(OnlineOrderingServiceBehaviors.GetOnlineOrder, query => Get($"/api/online/orders/{query.OrderId.Value}/v1"))
        .Refusal(nameof(DomainError), _ => new DomainError())
        .InvalidInput(errors => new InputValidationException(errors))
        .NotFound(detail => new NotFoundException(detail ?? ""));

    private static HttpRequestMessage Get(string path) => new(HttpMethod.Get, path);

    private static HttpRequestMessage Post<TBody>(string path, TBody body) =>
        new(HttpMethod.Post, path) { Content = JsonContent.Create(body, options: SalesJson.Options) };
}
