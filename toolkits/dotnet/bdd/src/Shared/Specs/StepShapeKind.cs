using NoesisVision.Annotations.Logical;

namespace NoesisVision.BddToolkit.Shared.Specs;

/// <summary>The kind of a step as read: an <c>And</c> has taken the kind of the stage it stands in.</summary>
[ValueObject]
internal enum StepShapeKind
{
    Given,
    When,
    Then
}
