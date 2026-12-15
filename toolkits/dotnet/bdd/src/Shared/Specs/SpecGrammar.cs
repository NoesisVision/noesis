using System.Collections.Concurrent;
using System.Linq;
using Microsoft.CodeAnalysis;
using NoesisVision.Annotations.Logical;

namespace NoesisVision.BddToolkit.Shared.Specs;

/// <summary>
/// The grammar of a spec as the toolkit marks it on its own API: <c>[Declares]</c>,
/// <c>[ScenarioStart]</c>, <c>[Illustrates]</c> and <c>[Step]</c>, and the types of the parts of
/// a step. A compilation that does not reference the toolkit has none.
/// </summary>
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

    /// <summary>The type of the actor of a step.</summary>
    public INamedTypeSymbol Actor { get; }

    /// <summary><c>Behavior&lt;TInput, TOutput&gt;</c>, the type of the behavior of a step and of a rule.</summary>
    public INamedTypeSymbol Behavior { get; }

    /// <summary><c>Rule&lt;TInput, TOutput&gt;</c>.</summary>
    public INamedTypeSymbol Rule { get; }

    public INamedTypeSymbol ManualProcess { get; }

    /// <summary>The enum of the kinds of a rule.</summary>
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

    /// <summary>The mark of a method of the toolkit; <see cref="GrammarMark.None"/> for any other method.</summary>
    public GrammarMark MarkOf(IMethodSymbol method)
    {
        var definition = (method.ReducedFrom ?? method).OriginalDefinition;
        return _marks.GetOrAdd(definition, Read);
    }

    public bool IsBehavior(ITypeSymbol type) => SymbolEqualityComparer.Default.Equals(type.OriginalDefinition, Behavior);

    public bool IsActor(ITypeSymbol type) => SymbolEqualityComparer.Default.Equals(type, Actor);

    /// <summary>A method of the toolkit itself: a link of a scenario chain without a mark, such as <c>On</c> or <c>Via</c>, must be one.</summary>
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

    /// <summary>The enum member an attribute's one argument names.</summary>
    private static string? MemberName(AttributeData attribute)
    {
        if (attribute.ConstructorArguments.Length != 1) return null;
        var argument = attribute.ConstructorArguments[0];
        return argument.Type?.GetMembers().OfType<IFieldSymbol>()
            .FirstOrDefault(member => member.HasConstantValue && Equals(member.ConstantValue, argument.Value))?.Name;
    }
}
