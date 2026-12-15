using NoesisVision.Annotations.Logical;

namespace NoesisVision.BddToolkit;

/// <summary>
/// Turns "run this behavior with this input" into a technical call at one level: the building
/// block itself, an API endpoint, the UI. A scenario does not know which level it runs at.
/// </summary>
[Gateway]
public interface Driver
{
    Task<TOutput> Execute<TInput, TOutput>(Behavior<TInput, TOutput> behavior, TInput input, StepContext context);
}
