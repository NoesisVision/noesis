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
using NoesisVision.TechToolkit.Time;
using NoesisVision.TechToolkit.Validation;
using OnlineOrderDetailsFinder = MyCompany.ECommerce.Sales.OnlineOrdering.OrderDetailsFinder;
using WholesaleOrderDetailsFinder = MyCompany.ECommerce.Sales.WholesaleOrdering.OrderDetailsFinder;

namespace MyCompany.ECommerce.Sales.Specs.Support;

public abstract class SalesApp(Level level, SalesDatabase? database = null) : WebApplicationFactory<Program>, IAsyncLifetime
{
    private string _connectionString = "Host=never-connected";

    public Driver Driver { get; private set; } = null!;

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

    public async ValueTask InitializeAsync()
    {
        if (database is not null) _connectionString = await database.GetConnectionString();
        if (level == Level.Api) UseKestrel(kestrel => kestrel.Listen(IPAddress.Loopback, 0));
        StartServer();
        ClientOptions.HandleCookies = false;
        ClientOptions.AllowAutoRedirect = false;
        Driver = level == Level.Api ? CreateApiDriver() : new ContainerDriver(Services);
    }

    private ApiDriver CreateApiDriver() => new ApiDriver(CreateClient(), Services)
        .Refusals(typeof(Order).Assembly)
        .InvalidInput(errors => new InputValidationException(errors))
        .NotFound(() => new NotFoundException("The message is only in the log of the application."));
}
