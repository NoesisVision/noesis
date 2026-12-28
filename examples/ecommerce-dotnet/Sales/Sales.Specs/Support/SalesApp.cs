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
using NoesisVision.BddToolkit;
using Xunit;
using OnlineOrderDetailsFinder = MyCompany.ECommerce.Sales.OnlineOrdering.OrderDetailsFinder;
using WholesaleOrderDetailsFinder = MyCompany.ECommerce.Sales.WholesaleOrdering.OrderDetailsFinder;

namespace MyCompany.ECommerce.Sales.Specs.Support;

/// <summary>
/// The real application at one level: the Program of the Startup project, its DI container and its
/// endpoints, with only infrastructure replaced by in-memory fakes. The level is fixed when the
/// application is made. A test class shares one as its class fixture: it starts before the
/// class's first test, and xunit disposes it after the last. A spec creates the data it reads,
/// under new ids, so its tests need no reset.
/// </summary>
public abstract class SalesApp(Level level) : WebApplicationFactory<Program>, IAsyncLifetime
{
    /// <summary>The driver of the level, once the application has started.</summary>
    public Driver Driver { get; private set; } = null!;

    /// <summary>
    /// No logging, and configuration files read once: <c>hostBuilder:reloadConfigOnChange</c> is the
    /// setting the application's builder honors, and a watcher of each file per application would
    /// add up. The start needs a connection string, but the fakes never connect.
    /// </summary>
    protected override void ConfigureWebHost(IWebHostBuilder web) => web
        .UseSetting("hostBuilder:reloadConfigOnChange", "false")
        .UseSetting("ConnectionStrings:Database", "Host=never-connected")
        .ConfigureLogging(logging => logging.ClearProviders())
        .ConfigureTestServices(services => services
            .Fake<Order.Repository, InMemoryOrders>()
            .AddSingleton(provider => (InMemoryOrders)provider.GetRequiredService<Order.Repository>())
            .Fake<WholesaleOrderDetailsFinder, InMemoryOrderDetails>()
            .Fake<OnlineOrderDetailsFinder, InMemoryOrderDetails>()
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
            .AddSingleton(provider => (SampleExchangeRates)provider.GetRequiredService<ExchangeRateProvider>()));

    /// <summary>
    /// Starts the application, with a real HTTP server (Kestrel on a free port) at API level, and a
    /// client that keeps no cookies and follows no redirects, so no actor's credentials outlive its step.
    /// </summary>
    public ValueTask InitializeAsync()
    {
        if (level == Level.Api) UseKestrel(kestrel => kestrel.Listen(IPAddress.Loopback, 0));
        StartServer();
        ClientOptions.HandleCookies = false;
        ClientOptions.AllowAutoRedirect = false;
        Driver = level == Level.Api ? SalesApi.DriverOf(CreateClient()) : new ContainerDriver(Services);
        return ValueTask.CompletedTask;
    }
}
