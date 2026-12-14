using Microsoft.CodeAnalysis;
using Noesis.Parser.CSharp.Mapping;
using Noesis.Parser.Model;
using NoesisVision.BddToolkit.Shared.Specs;
using Diagnostic = Noesis.Parser.Model.Diagnostic;
using DiagnosticSeverity = Noesis.Parser.Model.DiagnosticSeverity;
using DiagnosticSource = Noesis.Parser.Model.DiagnosticSource;

namespace Noesis.Parser.CSharp.Specs;

/// <summary>
/// The section <c>specs</c> of a project that references the BDD toolkit: the shapes the toolkit's
/// reader finds in each tree, as node ids, for the scenarios of xunit tests. A spec it cannot read
/// is a warning and is left out.
/// Reads trees in parallel; <see cref="Build"/> once every tree is read.
/// </summary>
internal sealed class SpecsReader
{
    private readonly ParseContext _context;
    private readonly SpecShapeReader _shapes;
    private readonly List<SpecRule> _rules = [];
    private readonly List<SpecManualProcess> _manualProcesses = [];
    private readonly List<SpecActor> _actors = [];
    private readonly List<SpecScenario> _scenarios = [];
    private readonly List<Diagnostic> _diagnostics = [];
    private readonly Lock _lock = new();

    private SpecsReader(ParseContext context, SpecGrammar grammar)
    {
        _context = context;
        _shapes = new SpecShapeReader(grammar, ModelOf);
    }

    /// <summary>The reader for a compilation that references the toolkit, else null.</summary>
    public static SpecsReader? For(ParseContext context) =>
        SpecGrammar.Of(context.Compilation) is { } grammar ? new SpecsReader(context, grammar) : null;

    /// <summary>The specs of one tree. Code the reader fails on leaves the tree's specs out with a warning, and the parse goes on.</summary>
    public void Read(SemanticModel model, CancellationToken cancellationToken)
    {
        try
        {
            ReadTree(model, cancellationToken);
        }
        catch (Exception exception) when (exception is not OperationCanceledException)
        {
            var file = model.SyntaxTree.GetRoot(cancellationToken).GetLocation();
            lock (_lock)
                _diagnostics.Add(Warning("NS2000", $"The specs of this file could not be read: {exception.Message}", file));
        }
    }

    private void ReadTree(SemanticModel model, CancellationToken cancellationToken)
    {
        var shapes = _shapes.Read(model, cancellationToken);
        var rules = new List<SpecRule>();
        var manualProcesses = new List<SpecManualProcess>();
        var actors = new List<SpecActor>();
        var scenarios = new List<SpecScenario>();
        var diagnostics = shapes.Problems.Select(problem => Warning(CodeOf(problem.Kind), problem.Message, problem.Location)).ToList();

        foreach (var declaration in shapes.Declarations)
        {
            var node = _context.Ids.Member(declaration.Field);
            switch (declaration.Element)
            {
                case DeclaredElement.Rule when Enum.TryParse<SpecRuleKind>(declaration.RuleKind, out var kind):
                    rules.Add(new SpecRule(node, declaration.Name, kind, IdOf(declaration.Behavior)));
                    break;
                case DeclaredElement.Rule:
                    diagnostics.Add(Warning("NS2006", $"The kind {declaration.RuleKind} of the rule {declaration.Field.Name} is not a kind of the system model, so the rule is not read.",
                        declaration.Field.Locations.FirstOrDefault()));
                    break;
                case DeclaredElement.ManualProcess:
                    manualProcesses.Add(new SpecManualProcess(node, declaration.Name));
                    break;
                case DeclaredElement.Actor:
                    actors.Add(new SpecActor(node, declaration.Name));
                    break;
            }
        }

        foreach (var scenario in shapes.Scenarios)
        {
            if (!XunitTests.IsTest(scenario.Method))
            {
                diagnostics.Add(Warning("NS2013", $"The method {scenario.Method.Name} returns a scenario but is no test, with neither [Fact] nor [Theory], so the scenario is not read.",
                    scenario.Method.Locations.FirstOrDefault()));
                continue;
            }

            var examples = XunitTests.ExamplesOf(scenario.Method, out var problem);
            if (problem is not null) diagnostics.Add(Warning("NS2010", problem, scenario.Method.Locations.FirstOrDefault()));
            scenarios.Add(new SpecScenario(
                _context.Ids.Member(scenario.Method),
                scenario.Name,
                new SpecIllustrates(scenario.Illustrates == IllustratedElement.Rule ? SpecElementKind.Rule : SpecElementKind.ManualProcess, _context.Ids.Member(scenario.Illustrated)),
                scenario.Steps.Select(StepOf).ToArray(),
                examples));
        }

        lock (_lock)
        {
            _rules.AddRange(rules);
            _manualProcesses.AddRange(manualProcesses);
            _actors.AddRange(actors);
            _scenarios.AddRange(scenarios);
            _diagnostics.AddRange(diagnostics);
        }
    }

    public (SpecsSection Specs, IReadOnlyList<Diagnostic> Diagnostics) Build() =>
        (SpecsSection.Sorted(_rules, _manualProcesses, _actors, _scenarios), _diagnostics);

    private SpecStep StepOf(StepShape step) => new(
        step.Kind switch
        {
            StepShapeKind.Given => SpecStepKind.Given,
            StepShapeKind.When => SpecStepKind.When,
            _ => SpecStepKind.Then,
        },
        step.Text,
        IdOf(step.Actor),
        IdOf(step.Behavior),
        _context.Locations.SpanOf(step.Location)!);

    private NodeId? IdOf(ISymbol? symbol) => symbol is null ? null : _context.Ids.Member(symbol);

    /// <summary>A tree of this compilation, or of a project it references, whose fields a spec may name.</summary>
    private SemanticModel? ModelOf(SyntaxTree tree)
    {
        var compilation = _context.Compilation;
        if (compilation.ContainsSyntaxTree(tree)) return compilation.GetSemanticModel(tree);
        return compilation.References.OfType<CompilationReference>()
            .Select(reference => reference.Compilation)
            .FirstOrDefault(referenced => referenced.ContainsSyntaxTree(tree))?.GetSemanticModel(tree);
    }

    private Diagnostic Warning(string code, string message, Location? location) =>
        new(DiagnosticSeverity.Warning, code, message, location is null ? null : _context.Locations.SpanOf(location), DiagnosticSource.Parser);

    private static string CodeOf(SpecProblemKind kind) => kind switch
    {
        SpecProblemKind.ScenarioNotReturned => "NS2001",
        SpecProblemKind.TextNotReadable => "NS2002",
        SpecProblemKind.IllustratedNotField => "NS2003",
        SpecProblemKind.ActorNotField => "NS2004",
        SpecProblemKind.DeclarationNotStaticReadonlyField => "NS2005",
        SpecProblemKind.NotConstant => "NS2006",
        SpecProblemKind.RuleWithoutBehavior => "NS2007",
        SpecProblemKind.BehaviorNotOneCall => "NS2008",
        SpecProblemKind.BehaviorNotReadable => "NS2009",
        SpecProblemKind.LinkNotReadable => "NS2011",
        _ => "NS2012",
    };
}
