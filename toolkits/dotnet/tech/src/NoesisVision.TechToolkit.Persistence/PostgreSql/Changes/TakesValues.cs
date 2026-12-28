using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Persistence.PostgreSql;

/// <summary>An <c>insert</c> that takes a row of values.</summary>
[TechnicalService]
public interface TakesValues<TRow, TNext>
{
    internal TNext Add(string row);
}
