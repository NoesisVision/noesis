using Microsoft.Playwright;
using NoesisVision.BddToolkit;

namespace MyCompany.ECommerce.Sales.UiSpike;

/// <summary>
/// The UI level: a behavior becomes what a user does on a page, and its output what the page then
/// shows. The step of a behavior builds the output from its input and from the page.
/// </summary>
public sealed class UiDriver(IPage page) : Driver
{
    private readonly Dictionary<object, Delegate> _steps = [];

    public UiDriver Map<TInput, TOutput>(Behavior<TInput, TOutput> behavior, Func<IPage, TInput, StepContext, Task<TOutput>> step)
    {
        if (!_steps.TryAdd(behavior, step))
            throw new InvalidOperationException($"\"{behavior.Name}\" is mapped to a page twice.");
        return this;
    }

    public Task<TOutput> Execute<TInput, TOutput>(Behavior<TInput, TOutput> behavior, TInput input, StepContext context)
    {
        context.CancellationToken.ThrowIfCancellationRequested();
        return _steps.TryGetValue(behavior, out var step)
            ? ((Func<IPage, TInput, StepContext, Task<TOutput>>)step)(page, input, context)
            : throw new BehaviorNotAtLevel(behavior.Name, DriverLevel.Ui, "the driver maps no page to it");
    }
}
