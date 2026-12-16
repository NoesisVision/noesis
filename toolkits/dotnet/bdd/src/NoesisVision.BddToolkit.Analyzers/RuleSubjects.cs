using Microsoft.CodeAnalysis;
using Microsoft.CodeAnalysis.Diagnostics;
using Microsoft.CodeAnalysis.Operations;
using NoesisVision.Annotations.Logical;
using NoesisVision.BddToolkit.Shared.Specs;

namespace NoesisVision.BddToolkit.Analyzers;

[DomainService]
internal static class RuleSubjects
{
    public static void Analyze(OperationAnalysisContext analysis, IInvocationOperation call, SpecGrammar grammar, SpecShapeReader reader, INamedTypeSymbol ruleScenario)
    {
        if (call.TargetMethod.Name != "On" || call.Arguments.Length != 1
            || !SymbolEqualityComparer.Default.Equals(call.TargetMethod.ContainingType.OriginalDefinition, ruleScenario)
            || Operations.Unwrap(call.Instance) is not IInvocationOperation illustrates
            || grammar.MarkOf(illustrates.TargetMethod) != GrammarMark.Illustrates || illustrates.Arguments.Length != 1
            || Operations.Unwrap(illustrates.Arguments[0].Value) is not IFieldReferenceOperation { Field: var field }
            || reader.ShapeOf(field, analysis.CancellationToken) is not { Subject: { } expected } rule) return;
        var given = Operations.Unwrap(call.Arguments[0].Value)?.Type;
        if (given is null || Unchecked(given) || Unchecked(expected)
            || analysis.Compilation.ClassifyCommonConversion(given, expected).Exists) return;
        analysis.ReportDiagnostic(Diagnostic.Create(Descriptors.SubjectOfAnotherType, call.Arguments[0].Syntax.GetLocation(),
            $"\"{rule.Name}\" runs on {Display(expected)}, not on {Display(given)}."));
    }

    private static bool Unchecked(ITypeSymbol type) =>
        type.SpecialType == SpecialType.System_Object
        || type.TypeKind is TypeKind.Dynamic or TypeKind.TypeParameter or TypeKind.Error;

    private static string Display(ITypeSymbol type) => type.ToDisplayString(SymbolDisplayFormat.MinimallyQualifiedFormat);
}
