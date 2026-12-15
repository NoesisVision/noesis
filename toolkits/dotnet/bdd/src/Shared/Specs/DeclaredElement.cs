using NoesisVision.Annotations.Logical;

namespace NoesisVision.BddToolkit.Shared.Specs;

/// <summary>What a field initialized by a <c>[Declares]</c> factory of the toolkit declares.</summary>
[ValueObject]
internal enum DeclaredElement
{
    Rule,
    ManualProcess,
    Actor,
    Behavior
}
