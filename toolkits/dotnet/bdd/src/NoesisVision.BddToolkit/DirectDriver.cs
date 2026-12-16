using NoesisVision.Annotations.Logical;

namespace NoesisVision.BddToolkit;

/// <summary>The lowest level: calls the behavior on a building block the test created.</summary>
[OutAdapter]
public sealed class DirectDriver(Func<Type, object?> find) : Driver
{
    /// <summary>Building blocks created by the test itself.</summary>
    public static DirectDriver Of(params object[] subjects) =>
        new(type => subjects.FirstOrDefault(type.IsInstanceOfType));

    public Task<TOutput> Execute<TInput, TOutput>(Behavior<TInput, TOutput> behavior, TInput input, StepContext context)
    {
        var subject = find(behavior.Subject) ??
                      throw new BehaviorNotAtLevel(behavior.Name, DriverLevel.BuildingBlock, $"the test gave no {TypeNames.Display(behavior.Subject)}");
        return behavior.InvokeOn(subject, input);
    }
}
