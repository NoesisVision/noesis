using System.Net;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using MyCompany.ECommerce.Sales.Clients;
using MyCompany.ECommerce.Sales.ExchangeRates;
using MyCompany.ECommerce.Sales.Integrations.RiskManagement;
using MyCompany.ECommerce.Sales.Orders;
using MyCompany.ECommerce.Sales.Pricing.Discounts;
using MyCompany.ECommerce.Sales.Pricing.PriceLists;
using MyCompany.ECommerce.Sales.Pricing.SpecialOffers;
using MyCompany.ECommerce.Sales.Time;
using OnlineOrderDetailsFinder = MyCompany.ECommerce.Sales.OnlineOrdering.OrderDetailsFinder;
using WholesaleOrderDetailsFinder = MyCompany.ECommerce.Sales.WholesaleOrdering.OrderDetailsFinder;

namespace MyCompany.ECommerce.Sales.Specs.Support;

/// <summary>
/// The real application at one level: the Program of the Startup project, its DI container and its
/// endpoints, with only infrastructure replaced by in-memory fakes. The orders are fakes too, unless
/// the application has a database. The level is fixed when the application is made. A test class shares one as its class fixture: it starts before the
/// class's first test, and xunit disposes it after the last. A spec creates the data it reads,
/// under new ids, so its tests need no reset.
/// </summary>
public abstract class SalesApp(Level level, SalesDatabase? database = null) : WebApplicationFactory<Program>, IAsyncLifetime
{
    private string _connectionString = "Host=never-connected";

    /// <summary>The driver of the level, once the application has started.</summary>
    public Driver Driver { get; private set; } = null!;

    /// <summary>
    /// No logging, and configuration files read once: <c>hostBuilder:reloadConfigOnChange</c> is the
    /// setting the application's builder honors, and a watcher of each file per application would
    /// add up. The start needs a connection string, but without a database nothing connects.
    /// </summary>
    protected override void ConfigureWebHost(IWebHostBuilder builder) => builder
        .UseSetting("hostBuilder:reloadConfigOnChange", "false")
        .UseSetting("ConnectionStrings:Database", _connectionString)
        .ConfigureLogging(logging => logging.ClearProviders())
        .ConfigureTestServices(services =>
        {
            FakeOtherSystems(services);
            if (database is null)
                FakeOrders(services);
        });

    private static void FakeOtherSystems(IServiceCollection services) => services
        .Fake<OrderEventsOutbox, RecordingOutbox>()
        .AddSingleton(provider => (RecordingOutbox)provider.GetRequiredService<OrderEventsOutbox>())
        .Fake<Clock, TestClock>()
        .AddSingleton(provider => (TestClock)provider.GetRequiredService<Clock>())
        .Fake<RiskManagementIntegration, SampleRiskLimits>()
        .AddSingleton(provider => (SampleRiskLimits)provider.GetRequiredService<RiskManagementIntegration>())
        .Fake<ClientRepository, SampleClients>()
        .Fake<PriceListRepository, FlatPriceList>()
        .Fake<DiscountsRepository, NoDiscounts>()
        .Fake<SpecialOffersInForce, SampleSpecialOffers>()
        .Fake<ExchangeRateProvider, SampleExchangeRates>()
        .AddSingleton(provider => (SampleExchangeRates)provider.GetRequiredService<ExchangeRateProvider>());

    private static void FakeOrders(IServiceCollection services) => services
        .Fake<Order.Repository, InMemoryOrders>()
        .AddSingleton(provider => (InMemoryOrders)provider.GetRequiredService<Order.Repository>())
        .Fake<WholesaleOrderDetailsFinder, InMemoryOrderDetails>()
        .Fake<OnlineOrderDetailsFinder, InMemoryOrderDetails>();

    /// <summary>
    /// Starts the application, with a real HTTP server (Kestrel on a free port) at API level, and a
    /// client that keeps no cookies and follows no redirects, so no actor's credentials outlive its step.
    /// </summary>
    public async ValueTask InitializeAsync()
    {
        if (database is not null) _connectionString = await database.GetConnectionString();
        if (level == Level.Api) UseKestrel(kestrel => kestrel.Listen(IPAddress.Loopback, 0));
        StartServer();
        ClientOptions.HandleCookies = false;
        ClientOptions.AllowAutoRedirect = false;
        Driver = level == Level.Api ? SalesApi.CreateDriver(CreateClient()) : new ContainerDriver(Services);
    }
}
