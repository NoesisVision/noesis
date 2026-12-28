using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Persistence.PostgreSql;

/// <summary>What a <c>select</c> list or a <c>returning</c> list takes.</summary>
[TechnicalService]
public interface Selectable : SqlNode;
