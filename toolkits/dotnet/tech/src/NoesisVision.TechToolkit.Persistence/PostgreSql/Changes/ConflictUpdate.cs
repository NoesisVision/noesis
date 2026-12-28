using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Persistence.PostgreSql;

/// <summary><c>do update</c> that needs its <c>set</c>.</summary>
[ValueObject]
public sealed class ConflictUpdate : TakesAssignments<AfterConflictUpdate>
{
    private readonly string _text;

    internal ConflictUpdate(string text) => _text = text;

    AfterConflictUpdate TakesAssignments<AfterConflictUpdate>.Assign(string assignment) => new($"{_text} do update\nset {assignment}");
}
