using Microsoft.CodeAnalysis;
using Microsoft.CodeAnalysis.CSharp;
using NoesisVision.BddToolkit.Shared.Specs;
using NoesisVision.TechToolkit;

namespace NoesisVision.BddToolkit.Tests;

/// <summary>
/// The shape reader of specs on code that the C# parser's fixture cannot hold, because it does
/// not compile, or that only the reader itself is about. The parser's tests cover the rest.
/// </summary>
public sealed class SpecShapeReaderTests
{
    private const string Declarations = """
        public sealed class Subject
        {
            public int Zero() => 0;
        }

        public static class Spec
        {
            public static readonly Behavior<Nothing, int> Zero = Bdd.Behavior((Subject subject) => subject.Zero());
            public static readonly Rule<Nothing, int> ZeroIsZero = Bdd.Rule(RuleKind.Computation).For(Zero);
            public static readonly string _ = "";
        }
        """;

    [Fact]
    public void ARuleThatNamesItselfOrAnotherRuleAsItsBehaviorIsReadWithoutOne()
    {
        var shapes = Read("""
            public static class Loops
            {
                public static readonly Behavior<Nothing, int> Loop = Bdd.Rule(RuleKind.Post).For(Loop);
                public static readonly Behavior<Nothing, int> First = Bdd.Rule(RuleKind.Post).For(Second);
                public static readonly Behavior<Nothing, int> Second = Bdd.Rule(RuleKind.Post).For(First);
            }
            """, allowErrors: true);

        Assert.All(shapes.Declarations.Where(declaration => declaration.Field.ContainingType.Name == "Loops"), rule => Assert.Null(rule.Behavior));
        Assert.Equal(3, shapes.Problems.Count(problem => problem.Kind == SpecProblemKind.BehaviorNotReadable));
    }

    [Fact]
    public void AScenarioWithAStepThatDoesNotCompileIsLeftOut()
    {
        var shapes = Read("""
            public sealed class Scenarios
            {
                [Xunit.Fact]
                public Task Wrong() => Bdd.Scenario()
                    .Rule(Spec.ZeroIsZero).On(new Subject())
                    .Given("a number", Spec.Zero, "not an input")
                    .When("zero is asked for")
                    .Then("it is zero", true);
            }
            """, allowErrors: true);

        Assert.Empty(shapes.Scenarios);
        Assert.Equal(SpecProblemKind.LinkNotReadable, Assert.Single(shapes.Problems).Kind);
    }

    [Fact]
    public void AHoleWhoseNameHasNoWordsIsTheName()
    {
        var shapes = Read("""
            public sealed class Scenarios
            {
                [Xunit.Fact]
                public Task Underscore() => Bdd.Scenario()
                    .Rule(Spec.ZeroIsZero).On(new Subject())
                    .When("zero is asked for")
                    .Then($"it is {Spec._}", true);
            }
            """);

        Assert.Equal(["zero is asked for", "it is _"], Assert.Single(shapes.Scenarios).Steps.Select(step => step.Text));
    }

    [Fact]
    public void AScenarioOfARuleOfAnotherFieldIsLeftOut()
    {
        var shapes = Read("""
            public sealed class Scenarios
            {
                private static readonly Rule<Nothing, int> Copy = Spec.ZeroIsZero;

                [Xunit.Fact]
                public Task OfACopy() => Bdd.Scenario()
                    .Rule(Copy).On(new Subject())
                    .When("zero is asked for")
                    .Then("it is zero", true);
            }
            """);

        Assert.Empty(shapes.Scenarios);
        Assert.Equal(SpecProblemKind.IllustratedNotField, Assert.Single(shapes.Problems).Kind);
    }

    /// <summary>The shapes of the tree <paramref name="source"/> is in, beside <see cref="Declarations"/>; it must compile unless errors are allowed.</summary>
    private static SpecShapes Read(string source, bool allowErrors = false)
    {
        const string Usings = "using System.Threading.Tasks;\nusing NoesisVision.BddToolkit;\n";
        var references = ((string)AppContext.GetData("TRUSTED_PLATFORM_ASSEMBLIES")!)
            .Split(Path.PathSeparator)
            .Concat([typeof(Bdd).Assembly.Location, typeof(UseCase<,>).Assembly.Location, typeof(FactAttribute).Assembly.Location])
            .Distinct()
            .Select(path => MetadataReference.CreateFromFile(path));
        var options = new CSharpParseOptions(LanguageVersion.CSharp14);
        var tested = CSharpSyntaxTree.ParseText(Usings + source, options);
        var compilation = CSharpCompilation.Create("Spec",
            [CSharpSyntaxTree.ParseText(Usings + Declarations, options), tested],
            references,
            new CSharpCompilationOptions(OutputKind.DynamicallyLinkedLibrary, nullableContextOptions: NullableContextOptions.Enable));
        if (!allowErrors) Assert.Empty(compilation.GetDiagnostics().Where(diagnostic => diagnostic.Severity == DiagnosticSeverity.Error));
        var grammar = SpecGrammar.Of(compilation) ?? throw new InvalidOperationException("The compilation does not reference the toolkit.");
        var reader = new SpecShapeReader(grammar, tree => compilation.ContainsSyntaxTree(tree) ? compilation.GetSemanticModel(tree) : null);
        return reader.Read(compilation.GetSemanticModel(tested), TestContext.Current.CancellationToken);
    }
}
