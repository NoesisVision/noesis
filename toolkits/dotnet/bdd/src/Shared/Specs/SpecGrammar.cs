using System.Collections.Concurrent;
using System.Linq;
using Microsoft.CodeAnalysis;
using NoesisVision.Annotations.Logical;

namespace NoesisVision.BddToolkit.Shared.Specs;

[DomainService]
internal sealed class SpecGrammar
{
    private const string Toolkit = "NoesisVision.BddToolkit.";
    private const string Grammar = Toolkit + "Grammar.";

    private readonly INamedTypeSymbol _declares;
    private readonly INamedTypeSymbol _scenarioStart;
    private readonly INamedTypeSymbol _illustrates;
    private readonly INamedTypeSymbol _step;
    private readonly ConcurrentDictionary<IMethodSymbol, GrammarMark> _marks = new(SymbolEqualityComparer.Default);

    private SpecGrammar(INamedTypeSymbol declares, INamedTypeSymbol scenarioStart, INamedTypeSymbol illustrates, INamedTypeSymbol step,
        INamedTypeSymbol actor, INamedTypeSymbol behavior, INamedTypeSymbol rule, INamedTypeSymbol manualProcess, INamedTypeSymbol ruleKind)
    {
        _declares = declares;
        _scenarioStart = scenarioStart;
        _illustrates = illustrates;
        _step = step;
        Actor = actor;
        Behavior = behavior;
        Rule = rule;
        ManualProcess = manualProcess;
        RuleKind = ruleKind;
    }

    public INamedTypeSymbol Actor { get; }

    public INamedTypeSymbol Behavior { get; }

    public INamedTypeSymbol Rule { get; }

    public INamedTypeSymbol ManualProcess { get; }

    public INamedTypeSymbol RuleKind { get; }

    public static SpecGrammar? Of(Compilation compilation)
    {
        var declares = compilation.GetTypeByMetadataName(Grammar + "DeclaresAttribute");
        var scenarioStart = compilation.GetTypeByMetadataName(Grammar + "ScenarioStartAttribute");
        var illustrates = compilation.GetTypeByMetadataName(Grammar + "IllustratesAttribute");
        var step = compilation.GetTypeByMetadataName(Grammar + "StepAttribute");
        var actor = compilation.GetTypeByMetadataName(Toolkit + "Actor");
        var behavior = compilation.GetTypeByMetadataName(Toolkit + "Behavior`2");
        var rule = compilation.GetTypeByMetadataName(Toolkit + "Rule`2");
        var manualProcess = compilation.GetTypeByMetadataName(Toolkit + "ManualProcess");
        var ruleKind = compilation.GetTypeByMetadataName(Toolkit + "RuleKind");
        return declares is null || scenarioStart is null || illustrates is null || step is null
               || actor is null || behavior is null || rule is null || manualProcess is null || ruleKind is null
            ? null
            : new SpecGrammar(declares, scenarioStart, illustrates, step, actor, behavior, rule, manualProcess, ruleKind);
    }

    public GrammarMark MarkOf(IMethodSymbol method)
    {
        var definition = (method.ReducedFrom ?? method).OriginalDefinition;
        return _marks.GetOrAdd(definition, Read);
    }

    public bool IsBehavior(ITypeSymbol type) => SymbolEqualityComparer.Default.Equals(type.OriginalDefinition, Behavior);

    public bool IsActor(ITypeSymbol type) => SymbolEqualityComparer.Default.Equals(type, Actor);

    public bool IsOfToolkit(IMethodSymbol method) =>
        SymbolEqualityComparer.Default.Equals(method.ContainingAssembly, _declares.ContainingAssembly);

    private GrammarMark Read(IMethodSymbol method)
    {
        foreach (var attribute in method.GetAttributes())
        {
            var type = attribute.AttributeClass;
            if (SymbolEqualityComparer.Default.Equals(type, _scenarioStart)) return GrammarMark.ScenarioStart;
            if (SymbolEqualityComparer.Default.Equals(type, _illustrates)) return GrammarMark.Illustrates;
            if (SymbolEqualityComparer.Default.Equals(type, _declares))
                return MemberName(attribute) switch
                {
                    "Rule" => GrammarMark.DeclaresRule,
                    "ManualProcess" => GrammarMark.DeclaresManualProcess,
                    "Actor" => GrammarMark.DeclaresActor,
                    "Behavior" => GrammarMark.DeclaresBehavior,
                    _ => GrammarMark.None,
                };
            if (SymbolEqualityComparer.Default.Equals(type, _step))
                return MemberName(attribute) switch
                {
                    "Given" => GrammarMark.Given,
                    "When" => GrammarMark.When,
                    "Then" => GrammarMark.Then,
                    "Same" => GrammarMark.Same,
                    _ => GrammarMark.None,
                };
        }

        return GrammarMark.None;
    }

    private static string? MemberName(AttributeData attribute)
    {
        if (attribute.ConstructorArguments.Length != 1) return null;
        var argument = attribute.ConstructorArguments[0];
        return argument.Type?.GetMembers().OfType<IFieldSymbol>()
            .FirstOrDefault(member => member.HasConstantValue && Equals(member.ConstantValue, argument.Value))?.Name;
    }
}
