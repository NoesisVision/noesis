using Microsoft.Extensions.DependencyInjection;

namespace NoesisVision.TechToolkit.Application;

public static partial class DI
{
    private static async Task Verify(
        IServiceProvider services, string kind, IEnumerable<Type> serviceTypes, IEnumerable<string>? otherFailures = null)
    {
        await using var scope = services.CreateAsyncScope();

        var failures = serviceTypes
            .Select(serviceType => FailureOf(scope.ServiceProvider, serviceType))
            .OfType<string>()
            .Concat(otherFailures ?? [])
            .ToList();

        if (failures is not [])
        {
            throw new InvalidOperationException(
                $"{kind} are not wired correctly:{Environment.NewLine}{string.Join(Environment.NewLine, failures)}");
        }
    }

    private static string? FailureOf(IServiceProvider scope, Type serviceType)
    {
        try
        {
            var service = scope.GetRequiredService(serviceType);
            return scope.GetService<Decorators>() is not { } decorators || decorators.AreAround(service, serviceType)
                ? null
                : $" - {serviceType}: it is registered by hand, which leaves it without decorators.";
        }
        catch (InvalidOperationException exception)
        {
            return $" - {serviceType}: {exception.Message}";
        }
        catch (Exception exception)
        {
            return $" - {serviceType}: {exception.GetType().Name}: {exception.Message}";
        }
    }
}
