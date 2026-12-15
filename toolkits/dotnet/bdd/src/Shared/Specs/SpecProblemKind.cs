using NoesisVision.Annotations.Logical;

namespace NoesisVision.BddToolkit.Shared.Specs;

/// <summary>Why a spec cannot be read. The C# parser and the analyzers each give a kind a code of their own.</summary>
[ValueObject]
internal enum SpecProblemKind
{
    /// <summary>A scenario chain is not the value its test method returns.</summary>
    ScenarioNotReturned,

    /// <summary>A step text is neither a constant nor an interpolated string with readable holes.</summary>
    TextNotReadable,

    /// <summary>The rule or manual process a scenario illustrates is not named by a field that declares one.</summary>
    IllustratedNotField,

    /// <summary>The actor of a step is not named by a field that declares one.</summary>
    ActorNotField,

    /// <summary>A declaration is not the initializer of a static readonly field.</summary>
    DeclarationNotStaticReadonlyField,

    /// <summary>A given name, or the kind of a rule, is not a constant.</summary>
    NotConstant,

    /// <summary>A rule field gives no behavior: <c>Bdd.Rule(kind)</c> without <c>For</c>.</summary>
    RuleWithoutBehavior,

    /// <summary>The lambda of <c>Bdd.Behavior</c> is not one call of a method on its first parameter.</summary>
    BehaviorNotOneCall,

    /// <summary>A behavior is neither a method group nor a lambda, or a step names it other than by a behavior field.</summary>
    BehaviorNotReadable,

    /// <summary>A call in a scenario chain is not a method of the toolkit, or does not compile.</summary>
    LinkNotReadable,

    /// <summary>A test method returns more than one scenario.</summary>
    ScenarioNotOnlyOne
}
