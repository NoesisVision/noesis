namespace BddToolkit;

/// <summary>
/// Turns "run this behavior with this input" into a technical call at one level: the building
/// block itself, an API endpoint, the UI. A scenario does not know which level it runs at.
/// </summary>
public interface Driver
{
    Task<TOutput> Execute<TSubject, TInput, TOutput>(Behavior<TSubject, TInput, TOutput> behavior, TInput input);
}

/// <summary>The lowest level: calls the behavior on a building block the test created.</summary>
public sealed class DirectDriver(Func<Type, object?> find) : Driver
{
    /// <summary>Building blocks created by the test itself.</summary>
    public static DirectDriver Of(params object[] subjects) =>
        new(type => subjects.FirstOrDefault(type.IsInstanceOfType));

    public Task<TOutput> Execute<TSubject, TInput, TOutput>(Behavior<TSubject, TInput, TOutput> behavior, TInput input)
    {
        var subject = find(typeof(TSubject)) ??
                      throw new InvalidOperationException($"No {typeof(TSubject).Name} to run \"{behavior.Name}\" on.");
        return behavior.InvokeOn((TSubject)subject, input);
    }
}
