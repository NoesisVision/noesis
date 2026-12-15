using NoesisVision.Annotations.Logical;
using System.Text;

namespace NoesisVision.BddToolkit;

/// <summary>
/// A scenario as it runs. A step runs at once, when the chain reaches it, so an output of one
/// step is a plain value in the next. Every step is recorded, and a failure lists them.
/// </summary>
[Entity]
internal class ScenarioRun(string title, Driver driver, CancellationToken cancellationToken)
{
    private readonly List<string> _steps = [];
    private Exception? _keptError;
    private string _lastWhen = "";

    /// <summary>A step of plain code on the subject.</summary>
    public void Run(string keyword, string text, Action step) => Run(keyword, text, () =>
    {
        step();
        return Task.CompletedTask;
    });

    public void Run(string keyword, string text, Func<Task> step)
    {
        Begin(keyword, text);
        try
        {
            Wait(step);
        }
        catch (Exception error)
        {
            throw Failed($"{error.GetType().Name}: {error.Message}", error);
        }
    }

    /// <summary>A step that runs a behavior and expects it to succeed.</summary>
    public TOutput Execute<TInput, TOutput>(string keyword, string text, Actor? actor,
        Behavior<TInput, TOutput> behavior, TInput input)
    {
        Begin(keyword, text);
        try
        {
            return Wait(() => driver.Execute(behavior, input, ContextOf(actor, text)));
        }
        catch (Exception error)
        {
            throw Failed($"{error.GetType().Name}: {error.Message}", error);
        }
    }

    /// <summary>A When with output: whoever asks for the output expects success, so an error fails at once.</summary>
    public TOutput Act<TInput, TOutput>(string keyword, string text, Actor? actor,
        Behavior<TInput, TOutput> behavior, TInput input)
    {
        var output = Execute(keyword, text, actor, behavior, input);
        _lastWhen = $"{keyword} {text}";
        return output;
    }

    /// <summary>
    /// A When without output: an error is kept for the ThenThrows after it. A failure of the level
    /// fails at once: it is never a refusal of the domain.
    /// </summary>
    public void Attempt<TInput, TOutput>(string keyword, string text, Actor? actor,
        Behavior<TInput, TOutput> behavior, TInput input)
    {
        Begin(keyword, text);
        _lastWhen = $"{keyword} {text}";
        try
        {
            Wait(() => driver.Execute(behavior, input, ContextOf(actor, text)));
        }
        catch (LevelFailed error)
        {
            throw Failed($"{error.GetType().Name}: {error.Message}", error);
        }
        catch (Exception error)
        {
            _keptError = error;
        }
    }

    public void Check(string keyword, string text, bool holds, string condition)
    {
        Begin(keyword, text);
        if (!holds) throw Failed($"{condition} is false.");
    }

    /// <summary>The When before it must have been refused with this error.</summary>
    public void Throws<TException>(string text, Func<TException, bool>? matches, string condition)
        where TException : Exception
    {
        _steps.Add($"Then {text}");
        var error = _keptError;
        var when = _lastWhen;
        _keptError = null;
        if (error is not TException expected)
            throw Failed($"expected {typeof(TException).Name} from \"{when}\", got {error?.GetType().Name ?? "no error"}.", error);
        if (matches is null) return;
        bool matched;
        try
        {
            matched = matches(expected);
        }
        catch (Exception failure)
        {
            throw Failed($"{condition} failed on {typeof(TException).Name} from \"{when}\": {failure.GetType().Name}: {failure.Message}",
                failure);
        }

        if (!matched)
            throw Failed($"{typeof(TException).Name} from \"{when}\" does not match {condition}: {expected.Message}", expected);
    }

    private StepContext ContextOf(Actor? actor, string text) =>
        new() { Actor = actor, Text = text, CancellationToken = cancellationToken };

    private void Begin(string keyword, string text)
    {
        _steps.Add($"{keyword} {text}");
        if (_keptError is { } error)
            throw Failed($"\"{_lastWhen}\" failed with {error.GetType().Name}: {error.Message}", error);
    }

    private ScenarioFailed Failed(string reason, Exception? error = null)
    {
        var message = new StringBuilder($"{title} failed: {reason}");
        for (var i = 0; i < _steps.Count; i++)
            message.Append('\n').Append(i == _steps.Count - 1 ? ">>  " : "    ").Append(_steps[i]);
        return new ScenarioFailed(message.ToString(), error);
    }

    // On the calling thread, so that a value a step sets synchronously (an AsyncLocal) flows on
    // to the next one; a value set in an async method is restored when the method returns,
    // whoever waits. Through the thread pool only under a synchronization context or a task
    // scheduler of the caller, which a blocking wait could deadlock.
    private static void Wait(Func<Task> work)
    {
        if (CanWaitInline) work().GetAwaiter().GetResult();
        else Task.Run(work).GetAwaiter().GetResult();
    }

    private static T Wait<T>(Func<Task<T>> work) =>
        CanWaitInline ? work().GetAwaiter().GetResult() : Task.Run(work).GetAwaiter().GetResult();

    private static bool CanWaitInline =>
        SynchronizationContext.Current is null && TaskScheduler.Current == TaskScheduler.Default;
}
