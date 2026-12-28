using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Persistence.PostgreSql;

/// <summary>A table that can be written to.</summary>
[TechnicalService]
public interface TargetTable : TableReference;
