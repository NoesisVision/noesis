namespace NoesisVision.BddToolkit.Tests;

public sealed class RecordingDriver(Account account) : Driver
{
    private readonly DirectDriver _direct = DirectDriver.Of(account);

    public List<StepContext> Contexts { get; } = [];

    public Task<TOutput> Execute<TInput, TOutput>(Behavior<TInput, TOutput> behavior, TInput input, StepContext context)
    {
        Contexts.Add(context);
        return _direct.Execute(behavior, input, context);
    }
}
