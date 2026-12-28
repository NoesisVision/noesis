using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Persistence.PostgreSql;

/// <summary><c>then update</c> that needs its <c>set</c>.</summary>
[ValueObject]
public sealed class MergeUpdate : TakesAssignments<AfterMergeUpdate>
{
    private readonly string _text;

    internal MergeUpdate(string text) => _text = text;

    AfterMergeUpdate TakesAssignments<AfterMergeUpdate>.Assign(string assignment) => new($"{_text} set {assignment}");
}
