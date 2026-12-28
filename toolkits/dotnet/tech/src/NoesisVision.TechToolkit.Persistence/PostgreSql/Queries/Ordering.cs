using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Persistence.PostgreSql;

/// <summary>What <c>order by</c> takes.</summary>
[TechnicalService]
public interface Ordering : SqlNode;
