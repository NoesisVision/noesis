using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Persistence.PostgreSql;

/// <summary><c>then update set …</c></summary>
[ValueObject]
public sealed class AfterMergeUpdate : AfterMergeAction, TakesAssignments<AfterMergeUpdate>
{
    internal AfterMergeUpdate(string text) : base(text) { }

    AfterMergeUpdate TakesAssignments<AfterMergeUpdate>.Assign(string assignment) => new($"{Text}, {assignment}");
}
