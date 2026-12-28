using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Persistence.PostgreSql;

/// <summary>The keyword <c>null</c>. To compare with it, call <c>IsNull()</c>.</summary>
[ValueObject]
public sealed class NullKeyword
{
    internal NullKeyword() { }
}
