using NoesisVision.Annotations.Logical;
using System.Text;

namespace NoesisVision.BddToolkit;

[TechnicalService]
internal class ScenarioRun(string title, Driver driver, CancellationToken cancellationToken)
{
    private readonly List<Step> _steps = [];
    private Exception? _keptError;
    private string _lastWhen = "";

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

    public TOutput Execute<TInput, TOutput>(string keyword, string text, Actor? actor,
        Behavior<TInput, TOutput> behavior, TInput input)
    {
        Begin(keyword, text);
        try
        {
            return WithOutput(Wait(() => driver.Execute(behavior, input, ContextOf(actor, text))));
        }
        catch (Exception error)
        {
            throw Failed($"{error.GetType().Name}: {error.Message}", error);
        }
    }

    public TOutput Act<TInput, TOutput>(string keyword, string text, Actor? actor,
        Behavior<TInput, TOutput> behavior, TInput input)
    {
        var output = Execute(keyword, text, actor, behavior, input);
        _lastWhen = $"{keyword} {text}";
        return output;
    }

    public void Attempt<TInput, TOutput>(string keyword, string text, Actor? actor,
        Behavior<TInput, TOutput> behavior, TInput input)
    {
        Begin(keyword, text);
        _lastWhen = $"{keyword} {text}";
        try
        {
            WithOutput(Wait(() => driver.Execute(behavior, input, ContextOf(actor, text))));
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

    public void Check(string keyword, string text, Func<bool> holds, string condition) =>
        Check(keyword, text, () => Task.FromResult(holds()), condition);

    public void Check(string keyword, string text, Func<Task<bool>> holds, string condition)
    {
        var held = false;
        Run(keyword, text, async () => held = await holds());
        if (!held) throw Failed($"{condition} is false.");
    }

    public void Throws<TException>(string text, Func<TException, bool>? matches, string condition)
        where TException : Exception
    {
        _steps.Add(new Step($"Then {text}"));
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
        _steps.Add(new Step($"{keyword} {text}"));
        if (_keptError is { } error)
            throw Failed($"\"{_lastWhen}\" failed with {error.GetType().Name}: {error.Message}", error);
    }

    private TOutput WithOutput<TOutput>(TOutput output)
    {
        if (output is not Nothing)
            _steps[^1] = _steps[^1] with { HasOutput = true, Output = output };
        return output;
    }

    private ScenarioFailed Failed(string reason, Exception? error = null)
    {
        var message = new StringBuilder($"{title} failed: {reason}");
        for (var i = 0; i < _steps.Count; i++)
        {
            message.Append('\n').Append(i == _steps.Count - 1 ? ">>  " : "    ").Append(_steps[i].Text);
            if (_steps[i].HasOutput) message.Append("\n        output: ").Append(OutputText.Of(_steps[i].Output));
        }

        return new ScenarioFailed(message.ToString(), error);
    }

    private static void Wait(Func<Task> work)
    {
        if (CanWaitInline) work().GetAwaiter().GetResult();
        else Task.Run(work).GetAwaiter().GetResult();
    }

    private static T Wait<T>(Func<Task<T>> work) =>
        CanWaitInline ? work().GetAwaiter().GetResult() : Task.Run(work).GetAwaiter().GetResult();

    private static bool CanWaitInline =>
        SynchronizationContext.Current is null && TaskScheduler.Current == TaskScheduler.Default;

    private sealed record Step(string Text, bool HasOutput = false, object? Output = null);
}
