using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Persistence.PostgreSql;

/// <summary>The row of a query that names its columns: <c>Select(new { o.Id, Total = Sum(i.Price) })</c>.</summary>
[ValueObject]
public sealed class Named<TColumns>
{
    private Named() { }
}
