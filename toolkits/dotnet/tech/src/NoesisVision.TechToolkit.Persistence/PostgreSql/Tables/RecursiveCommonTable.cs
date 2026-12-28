using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Persistence.PostgreSql;

/// <summary>What <c>with recursive</c> takes.</summary>
[TechnicalService]
public interface RecursiveCommonTable
{
    internal string Declaration { get; }
}
