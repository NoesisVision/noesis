using System.Net;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using MyCompany.ECommerce.Sales.Clients;
using MyCompany.ECommerce.Sales.ExchangeRates;
using MyCompany.ECommerce.Sales.Integrations.RiskManagement;
using MyCompany.ECommerce.Sales.Orders;
using MyCompany.ECommerce.Sales.Pricing.Discounts;
using MyCompany.ECommerce.Sales.Pricing.PriceLists;
using MyCompany.ECommerce.Sales.Specs.OnlineOrdering;
using MyCompany.ECommerce.Sales.Specs.WholesaleOrdering;
using MyCompany.ECommerce.Sales.Time;
using NoesisVision.BddToolkit;

namespace MyCompany.ECommerce.Sales.Specs.Support;

/// <summary>
/// The real application: the Program of the Startup project, its DI container and its
/// endpoints. Only infrastructure is replaced, with in-memory fakes. It hands out a driver
/// for each level.
/// </summary>
public sealed class SalesTestHost : IDisposable
{
    private readonly WebApplicationFactory<Program> _app = new WebApplicationFactory<Program>()
        .WithWebHostBuilder(web => web.ConfigureTestServices(services => services
            .Fake<Order.Repository, InMemoryOrders>()
            .Fake<OrderEventsOutbox, DiscardingOutbox>()
            .Fake<Clock, FixedClock>()
            .Fake<RiskManagementIntegration, NoRiskLimits>()
            .Fake<ClientRepository, NormalClients>()
            .Fake<PriceListRepository, FlatPriceList>()
            .Fake<DiscountsRepository, NoDiscounts>()
            .Fake<ExchangeRateProvider, NoExchange>()));

    public static SalesTestHost Start() => new();

    public Driver DriverAt(Level level) => level switch
    {
        Level.Handler => new ContainerDriver(_app.Services),
        Level.Api => ApiDriver(),
        _ => throw new ArgumentOutOfRangeException(nameof(level))
    };

    /// <summary>Starts a real HTTP server (Kestrel on a free port) and maps each behavior to a request.</summary>
    private ApiDriver ApiDriver()
    {
        _app.UseKestrel(kestrel => kestrel.Listen(IPAddress.Loopback, 0));
        _app.StartServer();
        return new ApiDriver(_app.CreateClient())
            .Map(WholesaleOrderingServiceBehaviors.CreateWholesaleOrder, command => Post("/wholesale/orders", command))
            .Map(WholesaleOrderingServiceBehaviors.AddProductToWholesaleOrder, command => Post("/wholesale/orders/items", command))
            .Map(WholesaleOrderingServiceBehaviors.CalculateOffer, query => new HttpRequestMessage(HttpMethod.Get,
                $"/wholesale/orders/{query.OrderId}/offer?currencyCode={query.CurrencyCode}"))
            .Map(WholesaleOrderingServiceBehaviors.ConfirmOffer, command => Post("/wholesale/orders/offer-confirmations", command))
            .Map(WholesaleOrderingServiceBehaviors.PlaceWholesaleOrder, command => Post("/wholesale/orders/placements", command))
            .Map(OnlineOrderingServiceBehaviors.PriceCart, command => Post("/online/cart-pricings", command))
            .Map(OnlineOrderingServiceBehaviors.PlaceOnlineOrder, command => Post("/online/orders", command));
    }

    private static HttpRequestMessage Post<TBody>(string path, TBody body) =>
        new(HttpMethod.Post, path) { Content = JsonContent.Create(body) };

    public void Dispose() => _app.Dispose();
}
