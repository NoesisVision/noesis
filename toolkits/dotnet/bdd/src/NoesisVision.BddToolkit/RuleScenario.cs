using NoesisVision.Annotations.Logical;

namespace NoesisVision.BddToolkit;

/// <summary>Second link of a rule scenario: where the behavior of the rule runs.</summary>
[ValueObject]
public readonly struct RuleScenario<TInput, TOutput>(string name, Rule<TInput, TOutput> rule)
{
    /// <summary>
    /// On an instance the test created: a building block, or a use case built with fakes. It
    /// must be of the type the behavior of the rule runs on. Steps may be lambdas on it.
    /// </summary>
    public RuleOnSubject<TInput, TOutput>.StartStage On(object subject)
    {
        ArgumentNullException.ThrowIfNull(subject);
        return rule.Behavior.Subject.IsInstanceOfType(subject)
            ? new(new RuleRun<TInput, TOutput>(name, rule, DirectDriver.Of(subject), CancellationToken.None))
            : throw new ArgumentException(
                $"\"{rule.Name}\" runs on {rule.Behavior.Subject.Name}, not on {subject.GetType().Name}.", nameof(subject));
    }

    /// <summary>Through a driver: a DI container, an API, the UI. Every step runs a behavior.</summary>
    public RuleViaDriver<TInput, TOutput>.StartStage Via(Driver driver, CancellationToken cancellationToken = default) =>
        new(new RuleRun<TInput, TOutput>(name, rule, driver, cancellationToken));
}
