using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Persistence.PostgreSql;

/// <summary>A statement that can join tables.</summary>
[TechnicalService]
public interface Joinable<TNext>
{
    internal TNext Append(string join);
}
