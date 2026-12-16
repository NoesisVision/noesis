using NoesisVision.Annotations.Logical;

namespace NoesisVision.BddToolkit;

/// <summary>The kind of a business rule: the six kinds of a rule in the system model.</summary>
[ValueObject]
public enum RuleKind
{
    Validation,
    StateChange,
    Post,
    Computation,
    Coordination,
    Configuration
}
