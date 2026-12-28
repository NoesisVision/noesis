using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Persistence.PostgreSql;

/// <summary>The row of a query whose columns the compiler does not know.</summary>
[ValueObject]
public sealed class AnyRow
{
    private AnyRow() { }
}
