using System.Reflection;
using Microsoft.CodeAnalysis;
using Microsoft.CodeAnalysis.CSharp;
using NoesisVision.BddToolkit.Grammar;
using NoesisVision.TechToolkit;

namespace NoesisVision.BddToolkit.Tests;

/// <summary>The order of steps is enforced by the types of the chain: a step out of order does not compile.</summary>
public sealed class GrammarTests
{
    [Theory]
    [InlineData("""Bdd.Scenario().Rule(Rule).On(Subject).When("w", 1).Then("t", true)""")]
    [InlineData("""Bdd.Scenario().Rule(Rule).On(Subject).When("w", 1, out var o).Then("t", Twice, o, out var p).And("a", p == 4)""")]
    [InlineData("""Bdd.Scenario().ManualProcess(Process).Via(Driver).When("w", Holder, Twice, 1, out var o).And("w2", Holder, Twice, o).ThenThrows<Exception>("t")""")]
    [InlineData("""Bdd.Scenario().Rule(Rule).On(Subject).Given("g", () => { }).And("a", Twice, 1, out var x).When("w", x, out var o).Then("t", o == 4).And("a", () => { })""")]
    [InlineData("""Bdd.Scenario().Rule(Rule).On(Subject).Given("g", async () => await Task.Yield()).When("w", 1).Then("t", () => { }).Then("t2", Twice, 1)""")]
    [InlineData("""Bdd.Scenario().Rule(Rule).On(Subject).When("w", 1).ThenThrows<Exception>("t").And("a", true).When("w2", 2).ThenThrows<Exception>("t2", e => e.Message != "")""")]
    [InlineData("""Bdd.Scenario().Rule(Rule).Via(Driver).Given("g", Twice, 1, out var x).And("a", Twice, x).When("w", x).Then("t", Twice, 1, out var y).And("a", y == 2)""")]
    [InlineData("""Bdd.Scenario().Rule(Rule).Via(Driver, CancellationToken.None).When("w", 1, out var o).Then("t", o == 2).When("w2", o).ThenThrows<Exception>("t2")""")]
    [InlineData("""Bdd.Scenario().Rule(Pair).Via(Driver).When("w", 1, 2).Then("t", true).When("w2", 3, 4, out var sum).Then("t2", sum == 7)""")]
    [InlineData("""Bdd.Scenario().Rule(None).Via(Driver).When("w").Then("t", true).When("w2", out var n).Then("t2", n == 0)""")]
    [InlineData("""Bdd.Scenario().ManualProcess(Process).Via(Driver).When("w", Holder, Twice, 1).Then("t", true)""")]
    [InlineData("""Bdd.Scenario().ManualProcess(Process).Via(Driver).Given("g", Holder, Twice, 1, out var x).And("a", Holder, Twice, x).When("w", Holder, Twice, x).And("w2", Holder, Twice, 2).ThenThrows<Exception>("t").When("w3", Holder, Twice, 3, out var o).Then("t2", Holder, Twice, o, out var p).And("a2", p > 0).And("a3", Holder, Twice, 1)""")]
    public void AScenarioInTheOrderOfTheGrammarCompiles(string scenario) =>
        Assert.Empty(Errors(scenario));

    [Theory]
    [InlineData("CS1061", """Bdd.Scenario().Rule(Rule).On(Subject).When("w", 1).Given("g", () => { }).When("w2", 1).Then("t", true)""")] // Given after When
    [InlineData("CS1061", """Bdd.Scenario().Rule(Rule).On(Subject).When("w", 1).Then("t", true).Given("g", () => { }).When("w2", 1).Then("t2", true)""")] // Given after Then
    [InlineData("CS1061", """Bdd.Scenario().Rule(Rule).On(Subject).And("a", () => { }).When("w", 1).Then("t", true)""")] // And as the first step
    [InlineData("CS0029", """Bdd.Scenario().Rule(Rule).Via(Driver).Given("g", Twice, 1).When("w", 1)""")] // ends in a When
    [InlineData("CS0029", """Bdd.Scenario().Rule(Rule).Via(Driver).Given("g", Twice, 1)""")] // ends in a Given
    [InlineData("CS0029", """Bdd.Scenario().Rule(Rule).Via(Driver)""")] // has no step
    [InlineData("CS0411", """Bdd.Scenario().Rule(Rule).Via(Driver).Given("g", () => { }).When("w", 1).Then("t", true)""")] // a lambda Given after Via
    [InlineData("CS1660", """Bdd.Scenario().Rule(Rule).Via(Driver).When("w", 1).Then("t", () => { })""")] // a lambda Then after Via
    [InlineData("CS1061", """Bdd.Scenario().Rule(Rule).Via(Driver).Given("g", Twice, 1).Then("t", true)""")] // Then after Given
    [InlineData("CS1061", """Bdd.Scenario().Rule(Rule).On(Subject).When("w", 1).Then("t", true).ThenThrows<Exception>("t2")""")] // ThenThrows after Then
    [InlineData("CS1061", """Bdd.Scenario().Rule(Rule).On(Subject).ThenThrows<Exception>("t")""")] // ThenThrows as the first step
    [InlineData("CS1061", """Bdd.Scenario().Rule(Rule).On(Subject).When("w", 1, out var o).ThenThrows<Exception>("t")""")] // ThenThrows after a When with output
    [InlineData("CS1061", """Bdd.Scenario().Rule(Rule).On(Subject).When("w", 1).And("w2", Twice, 1).Then("t", true)""")] // a second When in a rule
    [InlineData("CS1503", """Bdd.Scenario().Rule(Rule).On(Subject).When("w", "one").Then("t", true)""")] // an input of another type
    [InlineData("CS1503", """Bdd.Scenario().Rule(Rule).On(Subject).When("w", Twice, 1).Then("t", true)""")] // a behavior in the When of a rule
    [InlineData("CS0411", """Bdd.Scenario().ManualProcess(Process).Via(Driver).Given("g", Twice, 1).When("w", Holder, Twice, 1).Then("t", true)""")] // a process step without an actor
    [InlineData("CS1660", """Bdd.Scenario().ManualProcess(Process).Via(Driver).When("w", Holder, Twice, 1).Then("t", () => { })""")] // a lambda in a process
    [InlineData("CS1061", """Bdd.Scenario().ManualProcess(Process).On(Subject).When("w", Holder, Twice, 1).Then("t", true)""")] // a process on a subject
    [InlineData("CS1061", """Bdd.Scenario().ManualProcess(Process).Via(Driver).Given("g", Holder, Twice, 1).Then("t", true)""")] // Then after Given in a process
    [InlineData("CS1061", """Bdd.Scenario().ManualProcess(Process).Via(Driver).When("w", Holder, Twice, 1).Given("g", Holder, Twice, 1).When("w2", Holder, Twice, 1).Then("t", true)""")] // Given after When in a process
    [InlineData("CS1929", """Bdd.Scenario().ManualProcess(Process).Via(Driver).When("w", Holder, Twice, 1).When("w2", Holder, Twice, 1).Then("t", true)""")] // When after When in a process
    [InlineData("CS1061", """Bdd.Scenario().ManualProcess(Process).Via(Driver).And("a", Holder, Twice, 1).When("w", Holder, Twice, 1).Then("t", true)""")] // And as the first step of a process
    [InlineData("CS1061", """Bdd.Scenario().ManualProcess(Process).Via(Driver).When("w", Holder, Twice, 1).And("w2", Holder, Twice, 2, out var o).ThenThrows<Exception>("t")""")] // ThenThrows after an action with output
    [InlineData("CS0029", """Bdd.Scenario().ManualProcess(Process).Via(Driver).Given("g", Holder, Twice, 1).When("w", Holder, Twice, 1)""")] // a process that ends in a When
    public void AScenarioOutOfTheOrderOfTheGrammarDoesNotCompile(string error, string scenario)
    {
        var errors = Errors(scenario).ToList();

        Assert.Contains(errors, each => each.Contains($": error {error}:", StringComparison.Ordinal));
        Assert.All(errors, each => Assert.Contains($"({ScenarioLine},", each));
    }

    [Fact]
    public void EveryStepIsMarkedWithItsKind()
    {
        var stages = typeof(Bdd).Assembly.GetExportedTypes()
            .Where(type => type.IsValueType && type.Name.EndsWith("Stage", StringComparison.Ordinal));
        var steps = stages
            .SelectMany(stage => stage.GetMethods(BindingFlags.Public | BindingFlags.Instance | BindingFlags.DeclaredOnly))
            .Concat(typeof(RuleInputs).GetMethods(BindingFlags.Public | BindingFlags.Static))
            .Where(method => method.Name is "Given" or "When" or "Then" or "And" or "ThenThrows")
            .ToList();

        Assert.True(steps.Count > 300, $"Only {steps.Count} steps found.");
        Assert.All(steps, step => Assert.Equal(KindOf(step.Name), step.GetCustomAttribute<StepAttribute>()?.Kind));
    }

    [Fact]
    public void DeclarationsAndTheStartOfAScenarioAreMarked()
    {
        Assert.Equal(SpecElement.Rule, typeof(Bdd).GetMethod(nameof(Bdd.Rule))!.GetCustomAttribute<DeclaresAttribute>()?.Element);
        Assert.Equal(SpecElement.ManualProcess,
            typeof(Bdd).GetMethod(nameof(Bdd.ManualProcess))!.GetCustomAttribute<DeclaresAttribute>()?.Element);
        Assert.Equal(SpecElement.Actor, typeof(Bdd).GetMethod(nameof(Bdd.Actor))!.GetCustomAttribute<DeclaresAttribute>()?.Element);
        Assert.All(typeof(Bdd).GetMethods().Where(method => method.Name == nameof(Bdd.Behavior)),
            behavior => Assert.Equal(SpecElement.Behavior, behavior.GetCustomAttribute<DeclaresAttribute>()?.Element));
        Assert.NotNull(typeof(Bdd).GetMethod(nameof(Bdd.Scenario))!.GetCustomAttribute<ScenarioStartAttribute>());
        Assert.NotNull(typeof(NewScenario).GetMethod(nameof(NewScenario.Rule))!.GetCustomAttribute<IllustratesAttribute>());
        Assert.NotNull(typeof(NewScenario).GetMethod(nameof(NewScenario.ManualProcess))!.GetCustomAttribute<IllustratesAttribute>());
    }

    private static StepKind KindOf(string method) => method switch
    {
        "Given" => StepKind.Given,
        "When" => StepKind.When,
        "And" => StepKind.Same,
        _ => StepKind.Then
    };

    // The line of the scenario in the source below, as a diagnostic shows it.
    private const int ScenarioLine = 26;

    private static IEnumerable<string> Errors(string scenario)
    {
        var source = $$"""
            using System;
            using System.Threading;
            using System.Threading.Tasks;
            using NoesisVision.BddToolkit;

            public sealed class Subject
            {
                public int Twice(int input) => input * 2;
                public int Add(int left, int right) => left + right;
                public int Zero() => 0;
            }

            public static class Spec
            {
                private static readonly Behavior<int, int> Twice = Bdd.Behavior((Subject subject, int input) => subject.Twice(input));
                private static readonly Behavior<(int, int), int> Add = Bdd.Behavior((Subject subject, int left, int right) => subject.Add(left, right));
                private static readonly Behavior<Nothing, int> Zero = Bdd.Behavior((Subject subject) => subject.Zero());
                private static readonly Rule<int, int> Rule = Bdd.Rule(RuleKind.Computation).For(Twice);
                private static readonly Rule<(int, int), int> Pair = Bdd.Rule(RuleKind.Computation).For(Add);
                private static readonly Rule<Nothing, int> None = Bdd.Rule(RuleKind.Computation).For(Zero);
                private static readonly ManualProcess Process = Bdd.ManualProcess();
                private static readonly Actor Holder = Bdd.Actor();
                private static readonly Subject Subject = new();
                private static readonly Driver Driver = DirectDriver.Of(Subject);

                public static Task Scenario() => {{scenario}};
            }
            """;
        var references = ((string)AppContext.GetData("TRUSTED_PLATFORM_ASSEMBLIES")!)
            .Split(Path.PathSeparator)
            .Concat([typeof(Bdd).Assembly.Location, typeof(UseCase<,>).Assembly.Location])
            .Distinct()
            .Select(path => MetadataReference.CreateFromFile(path));
        var compilation = CSharpCompilation.Create("Spec",
            [CSharpSyntaxTree.ParseText(source, new CSharpParseOptions(LanguageVersion.CSharp14))],
            references,
            new CSharpCompilationOptions(OutputKind.DynamicallyLinkedLibrary, nullableContextOptions: NullableContextOptions.Enable));
        return compilation.GetDiagnostics()
            .Where(diagnostic => diagnostic.Severity == DiagnosticSeverity.Error)
            .Select(diagnostic => diagnostic.ToString());
    }
}
