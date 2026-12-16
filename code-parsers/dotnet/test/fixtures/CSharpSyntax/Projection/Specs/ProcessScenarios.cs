using NoesisVision.BddToolkit;
using Xunit;

// A scenario of a manual process: an actor and a behavior in every step.
namespace CSharpSyntax.Projection.Specs;

public sealed class ProcessScenarios
{
    private static Driver Driver => throw new NotSupportedException("The fixture is parsed, never run.");

    [Fact]
    public Task ClerkDescribesWhatTheClientSent() => Bdd.Scenario()
        .ManualProcess(SpecDeclarations.OrderingByHand).Via(Driver)
        .Given("the clerk describes a number", SpecDeclarations.Clerk, SpecBehaviors.Describe, 5)
        .When("the client sends a command", SpecDeclarations.Client, SpecBehaviors.SameCommand)
        .And("the clerk describes it", SpecDeclarations.Clerk, SpecBehaviors.Describe, 7, out var described)
        .Then("the client reads the description", SpecDeclarations.Client, SpecBehaviors.Describe, 7);

    // A step that names no behavior of the scan keeps its text and gives no relation.
    [Fact]
    public Task TheClerkCounts() => Bdd.Scenario()
        .ManualProcess(SpecDeclarations.OrderingByHand).Via(Driver)
        .When("the clerk counts", SpecDeclarations.Clerk, SpecBehaviors.Counted, out var counted)
        .Then("the count is kept", counted == 0);
}
