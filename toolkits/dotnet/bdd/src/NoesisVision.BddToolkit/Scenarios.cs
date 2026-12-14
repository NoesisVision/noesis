using System.Runtime.CompilerServices;
using System.Runtime.ExceptionServices;

namespace BddToolkit;

/// <summary>First link of a scenario: what it illustrates.</summary>
public readonly struct ScenarioStart(string name)
{
    public RuleScenarioStart<TInput, TOutput> Rule<TInput, TOutput>(
        Rule<TInput, TOutput> rule) => new(name, rule);

    public ProcessScenarioStart ManualProcess(ManualProcess process) => new(name, process);
}

/// <summary>Second link of a rule scenario: where the behavior of the rule runs.</summary>
public readonly struct RuleScenarioStart<TInput, TOutput>(string name, Rule<TInput, TOutput> rule)
{
    /// <summary>
    /// On an instance the test created: a building block, or a use case built with fakes. It
    /// must be of the type the behavior of the rule runs on.
    /// </summary>
    public RuleScenario<TInput, TOutput> On(object subject) =>
        rule.Behavior.Subject.IsInstanceOfType(subject)
            ? new(name, rule, DirectDriver.Of(subject))
            : throw new ArgumentException(
                $"\"{rule.Name}\" runs on {rule.Behavior.Subject.Name}, not on {subject.GetType().Name}.", nameof(subject));

    /// <summary>Through a driver: a DI container, an API, the UI.</summary>
    public RuleScenario<TInput, TOutput> Via(Driver driver) => new(name, rule, driver);
}

/// <summary>Second link of a process scenario: the level its behaviors run at.</summary>
public readonly struct ProcessScenarioStart(string name, ManualProcess process)
{
    public ProcessScenario Via(Driver driver) => new(name, process, driver);
}

/// <summary>
/// Steps run at once, as the chain is evaluated. That is why an output of one step is a plain
/// value in the next one. The test method returns the scenario: the conversion to Task is the
/// last check, and nothing has to be called at the end.
/// </summary>
public abstract class ScenarioBase<TSelf>(string name) where TSelf : ScenarioBase<TSelf>
{
    private enum Section
    {
        Given,
        Then
    }

    private Section _section = Section.Given;
    private Exception? _thrownInWhen;

    public string Name { get; } = name;

    private TSelf Self => (TSelf)this;

    public TSelf Given(string name, Action step) => Step(Section.Given, step);

    public TSelf Given(string name, Func<Task> step) => Step(Section.Given, () => Wait(step));

    public TSelf Then(string name, Action assert) => Step(Section.Then, assert);

    /// <summary>The condition is a plain expression: it has just been evaluated, after the steps before it.</summary>
    public TSelf Then(string name, bool holds, [CallerArgumentExpression(nameof(holds))] string condition = "") =>
        Step(Section.Then, () =>
        {
            if (!holds) throw new StepFailed($"Then {name}: {condition} is false.");
        });

    /// <summary>Continues the section the previous step belongs to.</summary>
    public TSelf And(string name, Action step) => Step(_section, step);

    public TSelf And(string name, bool holds, [CallerArgumentExpression(nameof(holds))] string condition = "") =>
        Then(name, holds, condition);

    /// <summary>The When before it must have been refused with this error.</summary>
    public TSelf ThenThrows<TException>(string name) where TException : Exception
    {
        var thrown = _thrownInWhen;
        _thrownInWhen = null;
        _section = Section.Then;
        if (thrown is not TException)
            throw new StepFailed(
                $"Then {name}: expected {typeof(TException).Name}, got {thrown?.GetType().Name ?? "no error"}.", thrown);
        return Self;
    }

    /// <summary>A scenario is a test: the test method returns it and the test framework awaits it.</summary>
    public static implicit operator Task(ScenarioBase<TSelf> scenario)
    {
        try
        {
            scenario.RethrowErrorOfWhen();
            return Task.CompletedTask;
        }
        catch (Exception exception)
        {
            return Task.FromException(exception);
        }
    }

    /// <summary>A When without output: an error is kept for ThenThrows.</summary>
    private protected TSelf RunWhen(Func<Task> behavior)
    {
        RethrowErrorOfWhen();
        try
        {
            Wait(behavior);
        }
        catch (Exception exception)
        {
            _thrownInWhen = exception;
        }

        return Self;
    }

    /// <summary>A step that hands out an output: whoever asks for the output expects success.</summary>
    private protected TSelf RunForOutput<TOutput>(Func<Task<TOutput>> behavior, out TOutput output)
    {
        RethrowErrorOfWhen();
        output = Wait(behavior);
        return Self;
    }

    private TSelf Step(Section section, Action step)
    {
        RethrowErrorOfWhen();
        _section = section;
        step();
        return Self;
    }

    private void RethrowErrorOfWhen()
    {
        if (_thrownInWhen is { } exception) ExceptionDispatchInfo.Capture(exception).Throw();
    }

    // Off the caller's synchronization context, so that waiting can not deadlock.
    private static void Wait(Func<Task> work) => Task.Run(work).GetAwaiter().GetResult();

    private static T Wait<T>(Func<Task<T>> work) => Task.Run(work).GetAwaiter().GetResult();
}

public sealed class StepFailed(string message, Exception? inner = null) : Exception(message, inner);

/// <summary>
/// Scenario of a rule. When runs the behavior of the rule and nothing else. Given and Then can
/// run any behavior through the same driver, so the whole scenario stays at one level.
/// </summary>
public sealed class RuleScenario<TInput, TOutput> : ScenarioBase<RuleScenario<TInput, TOutput>>
{
    private readonly Driver _driver;

    internal RuleScenario(string name, Rule<TInput, TOutput> rule, Driver driver) : base(name)
    {
        Rule = rule;
        _driver = driver;
    }

    public Rule<TInput, TOutput> Rule { get; }

    public RuleScenario<TInput, TOutput> When(string name, TInput input) =>
        RunWhen(() => _driver.Execute(Rule.Behavior, input));

    public RuleScenario<TInput, TOutput> When(string name, TInput input, out TOutput output) =>
        RunForOutput(() => _driver.Execute(Rule.Behavior, input), out output);

    public RuleScenario<TInput, TOutput> Given<TIn, TOut>(string name,
        Behavior<TIn, TOut> behavior, TIn input) =>
        RunForOutput(() => _driver.Execute(behavior, input), out _);

    public RuleScenario<TInput, TOutput> Given<TIn, TOut>(string name,
        Behavior<TIn, TOut> behavior, TIn input, out TOut output) =>
        RunForOutput(() => _driver.Execute(behavior, input), out output);

    public RuleScenario<TInput, TOutput> And<TIn, TOut>(string name,
        Behavior<TIn, TOut> behavior, TIn input) =>
        RunForOutput(() => _driver.Execute(behavior, input), out _);

    public RuleScenario<TInput, TOutput> And<TIn, TOut>(string name,
        Behavior<TIn, TOut> behavior, TIn input, out TOut output) =>
        RunForOutput(() => _driver.Execute(behavior, input), out output);

    /// <summary>Looks at the outcome through a behavior, usually a query; conditions on its output follow.</summary>
    public RuleScenario<TInput, TOutput> Then<TIn, TOut>(string name,
        Behavior<TIn, TOut> behavior, TIn input, out TOut output) =>
        RunForOutput(() => _driver.Execute(behavior, input), out output);
}

/// <summary>Scenario of a manual process. In every step an actor runs any behavior.</summary>
public sealed class ProcessScenario : ScenarioBase<ProcessScenario>
{
    private readonly Driver _driver;

    internal ProcessScenario(string name, ManualProcess process, Driver driver) : base(name)
    {
        Process = process;
        _driver = driver;
    }

    public ManualProcess Process { get; }

    public ProcessScenario Given<TIn, TOut>(string name, Actor actor,
        Behavior<TIn, TOut> behavior, TIn input) =>
        RunForOutput(() => _driver.Execute(behavior, input), out _);

    public ProcessScenario Given<TIn, TOut>(string name, Actor actor,
        Behavior<TIn, TOut> behavior, TIn input, out TOut output) =>
        RunForOutput(() => _driver.Execute(behavior, input), out output);

    public ProcessScenario And<TIn, TOut>(string name, Actor actor,
        Behavior<TIn, TOut> behavior, TIn input) =>
        RunForOutput(() => _driver.Execute(behavior, input), out _);

    public ProcessScenario And<TIn, TOut>(string name, Actor actor,
        Behavior<TIn, TOut> behavior, TIn input, out TOut output) =>
        RunForOutput(() => _driver.Execute(behavior, input), out output);

    public ProcessScenario When<TIn, TOut>(string name, Actor actor,
        Behavior<TIn, TOut> behavior, TIn input) =>
        RunWhen(() => _driver.Execute(behavior, input));

    public ProcessScenario When<TIn, TOut>(string name, Actor actor,
        Behavior<TIn, TOut> behavior, TIn input, out TOut output) =>
        RunForOutput(() => _driver.Execute(behavior, input), out output);

    /// <summary>The actor looks at the outcome through a behavior, usually a query.</summary>
    public ProcessScenario Then<TIn, TOut>(string name, Actor actor,
        Behavior<TIn, TOut> behavior, TIn input, out TOut output) =>
        RunForOutput(() => _driver.Execute(behavior, input), out output);
}
