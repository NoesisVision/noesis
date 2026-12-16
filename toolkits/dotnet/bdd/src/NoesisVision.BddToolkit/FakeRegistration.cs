using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using NoesisVision.Annotations.Logical;

namespace NoesisVision.BddToolkit;

[TechnicalService]
public static class FakeRegistration
{
    /// <summary>
    /// Replaces every registration of <typeparamref name="TService"/> with one
    /// <typeparamref name="TFake"/>, a singleton, so a spec runs the real application with only its
    /// infrastructure faked: <c>ConfigureTestServices(services => services.Fake&lt;Clock, FixedClock&gt;())</c>.
    /// </summary>
    public static IServiceCollection Fake<TService, TFake>(this IServiceCollection services)
        where TService : class where TFake : class, TService =>
        services.RemoveAll<TService>().AddSingleton<TService, TFake>();
}
