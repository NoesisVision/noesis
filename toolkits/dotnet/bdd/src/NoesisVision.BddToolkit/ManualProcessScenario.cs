namespace NoesisVision.BddToolkit;

/// <summary>Second link of a manual process scenario: the level its behaviors run at.</summary>
public readonly struct ManualProcessScenario(string name, ManualProcess process)
{
    public ManualProcessViaDriver.StartStage Via(Driver driver, CancellationToken cancellationToken = default) =>
        new(new ScenarioRun($"Scenario \"{name}\" of manual process \"{process.Name}\"", driver, cancellationToken));
}
