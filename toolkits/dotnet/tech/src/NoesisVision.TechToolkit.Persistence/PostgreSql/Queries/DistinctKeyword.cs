using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Persistence.PostgreSql;

/// <summary>The keyword <c>distinct</c>, the first argument of <c>Select</c> or of an aggregate.</summary>
[ValueObject]
public sealed class DistinctKeyword : DistinctClause
{
    internal DistinctKeyword() : base("distinct") { }
}
