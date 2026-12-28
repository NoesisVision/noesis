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
            scope.GetRequiredService(serviceType);
            return null;
        }
        catch (InvalidOperationException exception)
        {
            return $" - {serviceType}: {exception.Message}";
        }
    }
}
