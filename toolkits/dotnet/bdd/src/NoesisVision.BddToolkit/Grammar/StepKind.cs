using NoesisVision.Annotations.Logical;

namespace NoesisVision.BddToolkit.Grammar;

/// <summary>The kind of a step. <see cref="Same"/> is <c>And</c>: it takes the kind of the stage it stands in.</summary>
[ValueObject]
public enum StepKind
{
    Given,
    When,
    Then,
    Same
}
