using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Application;

/// <summary>
/// Stops the startup when an event or a query has decorators, but somebody registered its subscriber or handler without
/// the toolkit, which leaves it without them.
/// </summary>
[TechnicalService]
internal sealed class HandlersRegisteredByHand(
    IServiceCollection services, IEnumerable<RegisteredHandler> registered, Decorators decorators) : IHostedLifecycleService
{
    public Task StartingAsync(CancellationToken cancellationToken)
    {
        var ofTheToolkit = registered.Select(handler => handler.Registration).ToHashSet();
        var failures = services
            .Where(service => IsEventSubscriberOrQueryHandler(service) && !ofTheToolkit.Contains(service) && decorators.AnyFor(service.ServiceType))
            .Select(service => $" - {service.ServiceType}{NameOf(service)}")
            .ToList();

        return failures is []
            ? Task.CompletedTask
            : throw new InvalidOperationException(
                "Handlers registered by hand get no decorators. Let AddEventSubscribers or AddQueryHandlers register them:" +
                $"{Environment.NewLine}{string.Join(Environment.NewLine, failures)}");
    }

    private static bool IsEventSubscriberOrQueryHandler(ServiceDescriptor service) =>
        !service.IsKeyedService &&
        (DI.IsClosing(service.ServiceType, typeof(EventSubscriber<>)) || DI.IsClosing(service.ServiceType, typeof(QueryHandler<,>)));

    private static string NameOf(ServiceDescriptor service) =>
        (service.ImplementationType ?? service.ImplementationInstance?.GetType()) is { } handler ? $": {handler}" : "";

    public Task StartAsync(CancellationToken cancellationToken) => Task.CompletedTask;

    public Task StartedAsync(CancellationToken cancellationToken) => Task.CompletedTask;

    public Task StoppingAsync(CancellationToken cancellationToken) => Task.CompletedTask;

    public Task StopAsync(CancellationToken cancellationToken) => Task.CompletedTask;

    public Task StoppedAsync(CancellationToken cancellationToken) => Task.CompletedTask;
}
