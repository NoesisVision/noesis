using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Persistence.PostgreSql;

/// <summary>A piece of SQL that the DSL has written.</summary>
[TechnicalService]
public interface SqlNode
{
    internal string Text { get; }
}
