using Microsoft.Extensions.DependencyInjection;

namespace NoesisVision.BddToolkit.Tests;

public sealed class FakeRegistrationTests
{
    [Fact]
    public void AFakeReplacesEveryRegistrationOfItsServiceWithOneSingleton()
    {
        var services = new ServiceCollection()
            .AddScoped<Rates, MarketRates>()
            .AddTransient<Rates, MarketRates>()
            .AddSingleton<Account>()
            .Fake<Rates, FixedRates>();

        Assert.Equal(
        [
            (typeof(Account), typeof(Account), ServiceLifetime.Singleton),
            (typeof(Rates), typeof(FixedRates), ServiceLifetime.Singleton),
        ], services.Select(service => (service.ServiceType, service.ImplementationType, service.Lifetime)));
    }
}
