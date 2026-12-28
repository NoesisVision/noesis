using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Persistence.PostgreSql;

/// <summary><c>distinct</c> or <c>distinct on (…)</c>, the first argument of <c>Select</c>.</summary>
[ValueObject]
public class DistinctClause
{
    internal DistinctClause(string text) => Text = text;

    internal string Text { get; }
}
