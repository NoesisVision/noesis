using Microsoft.Extensions.DependencyInjection;
using NoesisVision.BddToolkit;

namespace MyCompany.ECommerce.Sales.Specs.Support;

/// <summary>
/// The handler level: the building block comes from the DI container of the application. For a
/// behavior of an application service the building block is its UseCase delegate, so a
/// step creates only the dependencies of the behavior it runs.
/// </summary>
public sealed class ContainerDriver(IServiceProvider services) : Driver
{
    public async Task<TOutput> Execute<TInput, TOutput>(
        Behavior<TInput, TOutput> behavior, TInput input, StepContext context)
    {
        await using var scope = services.CreateAsyncScope();
        var subject = scope.ServiceProvider.GetRequiredService(behavior.Subject);
        return await behavior.InvokeOn(subject, input);
    }
}
