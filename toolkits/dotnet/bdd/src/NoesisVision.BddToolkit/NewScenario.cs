using NoesisVision.Annotations.Logical;
using NoesisVision.BddToolkit.Grammar;

namespace NoesisVision.BddToolkit;

/// <summary>First link of a scenario: what it illustrates.</summary>
[ValueObject]
public readonly struct NewScenario(string name)
{
    [Illustrates]
    public RuleScenario<TInput, TOutput> Rule<TInput, TOutput>(Rule<TInput, TOutput> rule) => new(name, rule);

    [Illustrates]
    public ManualProcessScenario ManualProcess(ManualProcess process) => new(name, process);
}
