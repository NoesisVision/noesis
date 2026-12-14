using System.Net;
using System.Net.Http.Json;
using BddToolkit;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using MyCompany.ECommerce.Sales.Clients;
using MyCompany.ECommerce.Sales.ExchangeRates;
using MyCompany.ECommerce.Sales.Integrations.RiskManagement;
using MyCompany.ECommerce.Sales.Orders;
using MyCompany.ECommerce.Sales.WholesaleOrdering;
using MyCompany.ECommerce.Sales.Pricing.Discounts;
using MyCompany.ECommerce.Sales.Pricing.PriceLists;
using MyCompany.ECommerce.Sales.Time;
using MyCompany.ECommerce.TechnicalStuff.Domain;

namespace MyCompany.ECommerce.Sales.Specs.Support;

/// <summary>The level a scenario runs at.</summary>
public enum Level
{
    Handler,
    Api
}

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
            .Map(Wholesale.CreateWholesaleOrder, command => Post("/wholesale/orders", command))
            .Map(Wholesale.AddProductToWholesaleOrder, command => Post("/wholesale/orders/items", command))
            .Map(Wholesale.CalculateOffer, query => new HttpRequestMessage(HttpMethod.Get,
                $"/wholesale/orders/{query.OrderId}/offer?currencyCode={query.CurrencyCode}"))
            .Map(Wholesale.ConfirmOffer, command => Post("/wholesale/orders/offer-confirmations", command))
            .Map(Wholesale.PlaceWholesaleOrder, command => Post("/wholesale/orders/placements", command))
            .Map(Online.PriceCart, command => Post("/online/cart-pricings", command))
            .Map(Online.PlaceOnlineOrder, command => Post("/online/orders", command));
    }

    private static HttpRequestMessage Post<TBody>(string path, TBody body) =>
        new(HttpMethod.Post, path) { Content = JsonContent.Create(body) };

    public void Dispose() => _app.Dispose();
}

internal static class FakeRegistration
{
    public static IServiceCollection Fake<TService, TFake>(this IServiceCollection services)
        where TService : class where TFake : class, TService =>
        services.RemoveAll<TService>().AddSingleton<TService, TFake>();
}

/// <summary>
/// The handler level: the building block comes from the DI container of the application. For a
/// behavior of an application service the building block is its UseCase delegate, so a
/// step creates only the dependencies of the behavior it runs.
/// </summary>
public sealed class ContainerDriver(IServiceProvider services) : Driver
{
    public async Task<TOutput> Execute<TInput, TOutput>(
        Behavior<TInput, TOutput> behavior, TInput input)
    {
        await using var scope = services.CreateAsyncScope();
        var subject = scope.ServiceProvider.GetRequiredService(behavior.Subject);
        return await behavior.InvokeOn(subject, input);
    }
}

/// <summary>
/// The API level: a behavior becomes an HTTP request, its output is the JSON of the response,
/// and a refusal (422) becomes the domain error again.
/// </summary>
public sealed class ApiDriver(HttpClient http) : Driver
{
    private readonly Dictionary<object, Delegate> _requests = [];

    public ApiDriver Map<TInput, TOutput>(
        Behavior<TInput, TOutput> behavior, Func<TInput, HttpRequestMessage> request)
    {
        _requests.Add(behavior, request);
        return this;
    }

    public async Task<TOutput> Execute<TInput, TOutput>(
        Behavior<TInput, TOutput> behavior, TInput input)
    {
        if (!_requests.TryGetValue(behavior, out var request))
            throw new InvalidOperationException($"\"{behavior.Name}\" has no API endpoint in this driver.");
        using var response = await http.SendAsync(((Func<TInput, HttpRequestMessage>)request)(input));
        if (response.StatusCode == HttpStatusCode.UnprocessableEntity) throw new DomainError();
        response.EnsureSuccessStatusCode();
        return (await response.Content.ReadFromJsonAsync<TOutput>())!;
    }
}
