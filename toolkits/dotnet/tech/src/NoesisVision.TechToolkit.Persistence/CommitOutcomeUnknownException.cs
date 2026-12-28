using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Persistence;

/// <summary>
/// The connection broke while the database committed, so the work may or may not have been saved. Repeating it blindly
/// can do it twice: check its effect first.
/// </summary>
[ValueObject]
public sealed class CommitOutcomeUnknownException(Exception cause)
    : Exception("The commit was interrupted; the work may or may not have been saved.", cause);
