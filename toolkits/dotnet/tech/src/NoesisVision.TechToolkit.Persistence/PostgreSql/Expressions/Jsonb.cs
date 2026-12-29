using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Persistence.PostgreSql;

/// <summary>
/// The type of a <c>jsonb</c> column, and a constant of it. A parameter of this type takes a string:
/// <c>Param&lt;Jsonb&gt;("Data")</c> is <c>@Data::jsonb</c>.
/// </summary>
[ValueObject]
public readonly record struct Jsonb(string Json)
{
    public override string ToString() => Json;
}
