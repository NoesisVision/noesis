using Microsoft.CodeAnalysis;
using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Persistence.Generators;

[ValueObject]
internal static class Descriptors
{
    private const string RowOfATableTitle =
        "The row type of a [Table] is a partial record with a primary constructor, and each type around it is partial";

    public static readonly DiagnosticDescriptor RowOfATable = new(
        "SQL101",
        RowOfATableTitle,
        "{0}",
        "NoesisVision.TechToolkit.Persistence",
        DiagnosticSeverity.Error,
        isEnabledByDefault: true,
        description: RowOfATableTitle + ".");
}
