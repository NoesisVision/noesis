using Microsoft.CodeAnalysis;
using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Persistence.Generators;

[ValueObject]
internal static class Descriptors
{
    private const string Category = "NoesisVision.TechToolkit.Persistence";

    private const string RowOfATableTitle =
        "The row type of a [Table] is a partial record with a primary constructor, and each type around it is partial";

    public static readonly DiagnosticDescriptor RowOfATable = new(
        "SQL101",
        RowOfATableTitle,
        "{0}",
        Category,
        DiagnosticSeverity.Error,
        isEnabledByDefault: true,
        description: RowOfATableTitle + ".");

    private const string ConstantOfSqlTitle = "A value that becomes a constant of the SQL is fixed in the code";

    public static readonly DiagnosticDescriptor ConstantOfSql = new(
        "SQL102",
        ConstantOfSqlTitle,
        "'{0}' would become a part of the SQL text, which is logged and prepared again for each value; "
        + "write Param<…>(\"…\") for a value that changes, or Literal(…) for one that may stand in the text",
        Category,
        DiagnosticSeverity.Error,
        isEnabledByDefault: true,
        description: ConstantOfSqlTitle + ".");
}
