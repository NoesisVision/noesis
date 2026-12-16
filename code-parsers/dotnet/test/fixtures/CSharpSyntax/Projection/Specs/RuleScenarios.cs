using CSharpSyntax.OtherProject.Projection;
using CSharpSyntax.OtherProject.Specs;
using CSharpSyntax.Projection.Behaviors;
using CSharpSyntax.Projection.Blocks;
using NoesisVision.BddToolkit;
using Xunit;

// Scenarios of rules: on a subject the test creates and through a driver, theories with their rows,
// every kind of hole in a text, two rounds of When and Then, and a rule of the other project.
namespace CSharpSyntax.Projection.Specs;

public sealed class RuleScenarios
{
    private const int Limit = 3;

    private static Driver Driver => throw new NotSupportedException("The fixture is parsed, never run.");

    public static string DefaultUnit => "digits";

    private static readonly string Separator = "-";

    [Fact]
    public Task CommandIsAccepted() => Bdd.Scenario()
        .Rule(SpecDeclarations.CommandsAreAccepted).On(new BehaviorForms())
        .Given("a service", () => { })
        .When("the command is sent")
        .Then("nothing is refused", true);

    [Theory]
    [InlineData(1, "1")]
    [InlineData(10, "10")]
    public Task NumberIsDescribed(int number, string description) => Bdd.Scenario("A number is described")
        .Rule(SpecDeclarations.DescriptionsAreDecimal).Via(Driver)
        .When($"{number} is described in at most {Limit} {DefaultUnit} at {EnumBlock.Second} level", number, out var described)
        .Then($"the description is {description}", described == description);

    [Fact]
    public Task ACountIsKept() => Bdd.Scenario()
        .Rule(SpecDeclarations.CountsAreKept).Via(Driver)
        .When("a count is taken", out var count)
        .Then("it is kept", count == 0);

    [Fact]
    public Task DtoIsChangedOnlyOnce() => Bdd.Scenario()
        .Rule(SpecDeclarations.DTOChangesAreChecked).On(new BehaviorForms())
        .Given("a dto", SpecBehaviors.DtoInputAndOutput, new DtoBlock(), out var dto)
        .And("another dto", SpecBehaviors.DtoInputAndOutput, new DtoBlock())
        .When("the dto is changed", dto)
        .Then("the change is accepted", true)
        .When("the dto is changed again", dto)
        .ThenThrows<InvalidOperationException>("the second change is refused")
        .And("the dto is as before", () => { });

    [Theory]
    [InlineData(null, new[] { 1, 2 }, EnumBlock.Second, typeof(DtoBlock), 1.5, true)]
    [InlineData("text", new int[0], EnumBlock.First, typeof(int), -2.0, false)]
    public Task ValuesOfEveryKindAreExamples(string? text, int[] numbers, EnumBlock kind, Type type, double ratio, bool flag) => Bdd.Scenario()
        .Rule(SpecDeclarations.CommandsAreAccepted).On(new BehaviorForms())
        .When($"the command is sent with {text}, split by {Separator}")
        .Then("nothing is refused", true);

    [Theory]
    [InlineData(null)]
    public Task ANullRowIsOneNullValue(string? text) => Bdd.Scenario()
        .Rule(SpecDeclarations.CommandsAreAccepted).On(new BehaviorForms())
        .When($"the command is sent with {text}")
        .Then("nothing is refused", true);

    [Fact]
    public Task ATargetIsReached() => Bdd.Scenario()
        .Rule(SpecsInOtherProject.TargetsAreReached).On(new BlockFromOtherProject())
        .Given("a target", SpecsInOtherProject.Target)
        .When("the target is reached")
        .Then("nothing is refused", true);
}
