using NoesisVision.Annotations.Logical;

namespace NoesisVision.BddToolkit.Shared.Specs;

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
