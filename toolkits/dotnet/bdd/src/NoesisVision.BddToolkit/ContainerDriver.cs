using Microsoft.Extensions.DependencyInjection;
using NoesisVision.Annotations.Logical;

namespace NoesisVision.BddToolkit;

/// <summary>
/// The level of application services: the subject of a behavior comes from a DI container, the
/// application's own, in a scope of its own for each step. The subject of a behavior of an
/// application service is its use case, so a step creates only the dependencies of the behavior
/// it runs. A subject the container lacks, or cannot create, fails the scenario.
/// </summary>
[OutAdapter]
public sealed class ContainerDriver(IServiceProvider services) : Driver
{
    public async Task<TOutput> Execute<TInput, TOutput>(Behavior<TInput, TOutput> behavior, TInput input, StepContext context)
    {
        await using var scope = services.CreateAsyncScope();
        object? subject;
        try
        {
            subject = scope.ServiceProvider.GetService(behavior.Subject);
        }
        catch (InvalidOperationException error)
        {
            throw new BehaviorNotAtLevel(behavior.Name, DriverLevel.ApplicationService,
                $"the container cannot create {TypeNames.Display(behavior.Subject)}: {error.Message.TrimEnd('.')}");
        }

        return await behavior.InvokeOn(
            subject ?? throw new BehaviorNotAtLevel(behavior.Name, DriverLevel.ApplicationService,
                $"the container has no {TypeNames.Display(behavior.Subject)}"),
            input);
    }
}
