using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Persistence.PostgreSql;

/// <summary>A statement with a <c>set</c>.</summary>
[TechnicalService]
public interface TakesAssignments<TNext>
{
    internal TNext Assign(string assignment);
}
