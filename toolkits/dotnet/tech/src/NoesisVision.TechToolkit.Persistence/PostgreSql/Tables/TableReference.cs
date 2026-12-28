using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Persistence.PostgreSql;

/// <summary>What <c>from</c>, <c>using</c> and <c>join</c> take.</summary>
[TechnicalService]
public interface TableReference : SqlNode;
