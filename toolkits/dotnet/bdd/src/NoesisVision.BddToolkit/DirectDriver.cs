namespace NoesisVision.BddToolkit;

/// <summary>The lowest level: calls the behavior on a building block the test created.</summary>
public sealed class DirectDriver(Func<Type, object?> find) : Driver
{
    /// <summary>Building blocks created by the test itself.</summary>
    public static DirectDriver Of(params object[] subjects) =>
        new(type => subjects.FirstOrDefault(type.IsInstanceOfType));

    public Task<TOutput> Execute<TInput, TOutput>(Behavior<TInput, TOutput> behavior, TInput input, StepContext context)
    {
        var subject = find(behavior.Subject) ??
                      throw new InvalidOperationException($"No {behavior.Subject.Name} to run \"{behavior.Name}\" on.");
        return behavior.InvokeOn(subject, input);
    }
}
