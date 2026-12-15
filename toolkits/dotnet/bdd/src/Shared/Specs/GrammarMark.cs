using NoesisVision.Annotations.Logical;

namespace NoesisVision.BddToolkit.Shared.Specs;

/// <summary>The grammar attribute on a method of the toolkit.</summary>
[ValueObject]
internal enum GrammarMark
{
    None,
    DeclaresRule,
    DeclaresManualProcess,
    DeclaresActor,
    DeclaresBehavior,
    ScenarioStart,
    Illustrates,
    Given,
    When,
    Then,
    Same
}
