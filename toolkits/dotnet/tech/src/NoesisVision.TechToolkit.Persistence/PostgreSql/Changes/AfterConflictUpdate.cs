using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Persistence.PostgreSql;

/// <summary><c>do update set …</c></summary>
[ValueObject]
public sealed class AfterConflictUpdate : DataChange, TakesAssignments<AfterConflictUpdate>
{
    internal AfterConflictUpdate(string text) : base(text) { }

    /// <summary>Leaves the stored row as it is when the condition is false.</summary>
    public DataChange Where(SqlExpression<bool> condition) => new($"{Text}\nwhere {condition.Text}");

    AfterConflictUpdate TakesAssignments<AfterConflictUpdate>.Assign(string assignment) => new($"{Text}, {assignment}");
}
