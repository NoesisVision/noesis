using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;

namespace MyCompany.ECommerce.Sales.Specs.Support;

internal static class FakeRegistration
{
    public static IServiceCollection Fake<TService, TFake>(this IServiceCollection services)
        where TService : class where TFake : class, TService =>
        services.RemoveAll<TService>().AddSingleton<TService, TFake>();
}
