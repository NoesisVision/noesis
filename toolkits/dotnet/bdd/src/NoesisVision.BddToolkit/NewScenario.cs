using NoesisVision.Annotations.Logical;
using NoesisVision.BddToolkit.Grammar;

namespace NoesisVision.BddToolkit;

// The grammar of a scenario: start, { given }, round, { round }; round = when, { when }, then, { then }.
// RuleOnSubject, RuleViaDriver and ManualProcessViaDriver hold its stages. A stage is a struct over
// the running scenario, and a step returns the stage that follows, so a step out of order does not
// compile. A step that runs a behavior has one overload for each number of inputs, 0 to 7, with and
// without an output. A When with an output leads to a stage without ThenThrows: whoever asks for the
// output expects success. Only the Then stage converts to Task.

/// <summary>First link of a scenario: what it illustrates.</summary>
[ValueObject]
public readonly struct NewScenario(string name)
{
    [Illustrates]
    public RuleScenario<TInput, TOutput> Rule<TInput, TOutput>(Rule<TInput, TOutput> rule) => new(name, rule);

    [Illustrates]
    public ManualProcessScenario ManualProcess(ManualProcess process) => new(name, process);
}
