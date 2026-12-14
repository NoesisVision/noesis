namespace Noesis.Parser.Model;

/// <summary>
/// What the specs of an artifact declare, read from their shape (schema 2): rules, manual
/// processes, actors and scenarios, each sorted by node id. A reference is always a node id.
/// </summary>
public sealed record SpecsSection(
    IReadOnlyList<SpecRule> Rules,
    IReadOnlyList<SpecManualProcess> ManualProcesses,
    IReadOnlyList<SpecActor> Actors,
    IReadOnlyList<SpecScenario> Scenarios)
{
    public static readonly SpecsSection Empty = new([], [], [], []);

    public static SpecsSection Sorted(IEnumerable<SpecRule> rules, IEnumerable<SpecManualProcess> manualProcesses, IEnumerable<SpecActor> actors, IEnumerable<SpecScenario> scenarios) =>
        new(
            rules.OrderBy(rule => rule.Node).ToArray(),
            manualProcesses.OrderBy(process => process.Node).ToArray(),
            actors.OrderBy(actor => actor.Node).ToArray(),
            scenarios.OrderBy(scenario => scenario.Node).ToArray());
}
