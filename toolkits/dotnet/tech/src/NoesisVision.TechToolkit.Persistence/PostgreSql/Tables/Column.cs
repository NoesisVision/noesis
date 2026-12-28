using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Persistence.PostgreSql;

/// <summary>A column of any type.</summary>
[TechnicalService]
public interface Column : SqlNode
{
    internal string Name { get; }

    internal Type ValueType { get; }
}
