using NoesisVision.Annotations.Logical;

namespace NoesisVision.BddToolkit;

[TechnicalService]
internal sealed class RuleRun<TInput, TOutput>(string name, Rule<TInput, TOutput> rule, Driver driver,
    CancellationToken cancellationToken)
    : ScenarioRun($"Scenario \"{name}\" of rule \"{rule.Name}\"", driver, cancellationToken)
{
    public void Attempt(string text, TInput input) => Attempt("When", text, null, rule.Behavior, input);

    public TOutput Act(string text, TInput input) => Act("When", text, null, rule.Behavior, input);
}
