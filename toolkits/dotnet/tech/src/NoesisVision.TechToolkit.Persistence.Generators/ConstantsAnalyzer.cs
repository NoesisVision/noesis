using System.Collections.Immutable;
using System.Linq;
using Microsoft.CodeAnalysis;
using Microsoft.CodeAnalysis.Diagnostics;
using Microsoft.CodeAnalysis.Operations;
using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Persistence.Generators;

/// <summary>SQL102 on each value that a member with <c>[ConstantsOnly]</c> takes and the code does not fix.</summary>
[DiagnosticAnalyzer(LanguageNames.CSharp)]
[InAdapter]
internal sealed class ConstantsAnalyzer : DiagnosticAnalyzer
{
    private const string ConstantsOnlyAttribute = "NoesisVision.TechToolkit.Persistence.PostgreSql.ConstantsOnlyAttribute";

    public override ImmutableArray<DiagnosticDescriptor> SupportedDiagnostics { get; } = [Descriptors.ConstantOfSql];

    public override void Initialize(AnalysisContext context)
    {
        context.ConfigureGeneratedCodeAnalysis(GeneratedCodeAnalysisFlags.None);
        context.EnableConcurrentExecution();
        context.RegisterCompilationStartAction(static start =>
        {
            if (start.Compilation.GetTypeByMetadataName(ConstantsOnlyAttribute) is not { } constantsOnly) return;
            start.RegisterOperationAction(analysis =>
            {
                var conversion = (IConversionOperation)analysis.Operation;
                if (TakesConstantsOnly(conversion.OperatorMethod, constantsOnly))
                    ReportUnlessFixed(analysis, conversion.Operand, conversion.IsImplicit ? conversion.Operand : conversion);
            }, OperationKind.Conversion);
            start.RegisterOperationAction(analysis =>
            {
                var call = (IInvocationOperation)analysis.Operation;
                if (!TakesConstantsOnly(call.TargetMethod, constantsOnly)) return;
                foreach (var argument in call.Arguments)
                    ReportUnlessFixed(analysis, argument.Value, argument.Value);
            }, OperationKind.Invocation);
        });
    }

    private static bool TakesConstantsOnly(IMethodSymbol? method, INamedTypeSymbol constantsOnly) =>
        method is not null
        && SymbolEqualityComparer.Default.Equals(method.ContainingAssembly, constantsOnly.ContainingAssembly)
        && method.OriginalDefinition.GetAttributes()
            .Any(attribute => SymbolEqualityComparer.Default.Equals(attribute.AttributeClass, constantsOnly));

    private static void ReportUnlessFixed(OperationAnalysisContext analysis, IOperation value, IOperation place)
    {
        if (!IsFixed(value))
            analysis.ReportDiagnostic(Diagnostic.Create(Descriptors.ConstantOfSql, place.Syntax.GetLocation(), value.Syntax.ToString()));
    }

    private static bool IsFixed(IOperation? value) => value switch
    {
        null => false,
        { ConstantValue.HasValue: true } or IDefaultValueOperation => true,
        IFieldReferenceOperation { Field: { IsStatic: true, IsReadOnly: true } } => true,
        IConversionOperation conversion => IsFixed(conversion.Operand),
        IUnaryOperation unary => IsFixed(unary.Operand),
        IBinaryOperation binary => IsFixed(binary.LeftOperand) && IsFixed(binary.RightOperand),
        IInvocationOperation { Instance: null, Arguments.Length: > 0 } factory => factory.Arguments.All(argument => IsFixed(argument.Value)),
        IObjectCreationOperation { Initializer: null } creation => creation.Arguments.All(argument => IsFixed(argument.Value)),
        IArrayCreationOperation { Initializer: { } elements } => elements.ElementValues.All(IsFixed),
        ICollectionExpressionOperation collection => collection.Elements.All(IsFixed),
        _ => false,
    };
}
