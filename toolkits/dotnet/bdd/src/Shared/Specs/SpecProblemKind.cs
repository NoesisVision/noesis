using NoesisVision.Annotations.Logical;

namespace NoesisVision.BddToolkit.Shared.Specs;

[ValueObject]
internal enum SpecProblemKind
{
    ScenarioNotReturned,

    TextNotReadable,

    IllustratedNotField,

    ActorNotField,

    DeclarationNotStaticReadonlyField,

    NotConstant,

    RuleWithoutBehavior,

    BehaviorNotOneCall,

    BehaviorNotReadable,

    LinkNotReadable,

    ScenarioNotOnlyOne
}
