using System.Collections.Immutable;
using Microsoft.CodeAnalysis;
using Microsoft.CodeAnalysis.Diagnostics;
using Microsoft.CodeAnalysis.Operations;
using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Persistence.Generators;

[DiagnosticAnalyzer(LanguageNames.CSharp)]
[InAdapter]
internal sealed class ConditionsAnalyzer : DiagnosticAnalyzer
{
    private const string SqlExpression = "NoesisVision.TechToolkit.Persistence.PostgreSql.SqlExpression`1";

    public override ImmutableArray<DiagnosticDescriptor> SupportedDiagnostics { get; } = [Descriptors.ConditionOfSql];

    public override void Initialize(AnalysisContext context)
    {
        context.ConfigureGeneratedCodeAnalysis(GeneratedCodeAnalysisFlags.None);
        context.EnableConcurrentExecution();
        context.RegisterCompilationStartAction(static start =>
        {
            if (start.Compilation.GetTypeByMetadataName(SqlExpression) is not { } sqlExpression) return;
            start.RegisterOperationAction(analysis =>
            {
                var test = (IUnaryOperation)analysis.Operation;
                if (AsksCSharp(test, sqlExpression))
                    analysis.ReportDiagnostic(Diagnostic.Create(
                        Descriptors.ConditionOfSql, test.Operand.Syntax.GetLocation(), test.Operand.Syntax.ToString()));
            }, OperationKind.Unary);
        });
    }

    private static bool AsksCSharp(IUnaryOperation operation, INamedTypeSymbol sqlExpression) =>
        operation is { OperatorKind: UnaryOperatorKind.True or UnaryOperatorKind.False, OperatorMethod: { } method }
        && SymbolEqualityComparer.Default.Equals(method.Parameters[0].Type.OriginalDefinition, sqlExpression);
}
