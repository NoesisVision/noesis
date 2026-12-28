using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Persistence.PostgreSql;

/// <summary>The values become the text of the SQL, so the analyzer <c>SQL102</c> refuses one that the code does not fix.</summary>
[AttributeUsage(AttributeTargets.Method)]
[ValueObject]
internal sealed class ConstantsOnlyAttribute : Attribute;
