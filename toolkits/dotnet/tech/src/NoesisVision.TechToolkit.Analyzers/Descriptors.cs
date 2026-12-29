using Microsoft.CodeAnalysis;
using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Analyzers;

[ValueObject]
internal static class Descriptors
{
    private const string DefaultValueObjectTitle = "A value object that is a struct is created by its constructor";

    public static readonly DiagnosticDescriptor DefaultValueObject = new(
        "TECH101",
        DefaultValueObjectTitle,
        "'{0}' can give {1} that no constructor has checked; call its constructor or a factory, or use '{1}?' for a value that may be missing",
        "NoesisVision.TechToolkit",
        DiagnosticSeverity.Error,
        isEnabledByDefault: true,
        description: DefaultValueObjectTitle + ".");
}
