using System.Linq;
using Microsoft.CodeAnalysis;
using Microsoft.CodeAnalysis.Diagnostics;
using Microsoft.CodeAnalysis.Operations;
using NoesisVision.Annotations.Logical;
using NoesisVision.BddToolkit.Shared.Specs;

namespace NoesisVision.BddToolkit.Analyzers;

/// <summary>
/// BDD106: <c>Bdd.Behavior(method)</c> names a use case. The checks of the conversion of
/// <c>UseCaseFactory</c> at run time, at compile time, with the same messages.
/// </summary>
[DomainService]
internal static class UseCaseBehaviors
{
    private const string ApplicationService = "NoesisVision.Annotations.Logical.ApplicationServiceAttribute";

    public static void Analyze(OperationAnalysisContext analysis, IInvocationOperation call, SpecGrammar grammar, INamedTypeSymbol useCase)
    {
        if (grammar.MarkOf(call.TargetMethod) != GrammarMark.DeclaresBehavior
            || call.Arguments.FirstOrDefault()?.Parameter?.Type.SpecialType != SpecialType.System_Delegate
            || Operations.Unwrap(call.Arguments[0].Value) is not IMethodReferenceOperation { Method: var method }) return;
        var where = $"{method.ContainingType.Name}.{method.Name}";
        string? problem = null;
        if (!method.IsStatic || method.DeclaredAccessibility != Accessibility.Public)
            problem = $"{where} is not a public static method of an application service.";
        else if (!method.ContainingType.GetAttributes().Any(attribute => attribute.AttributeClass?.ToDisplayString() == ApplicationService))
            problem = $"{where}: {method.ContainingType.Name} is not marked [ApplicationService].";
        else if (ExpectedUseCase(call, grammar, useCase) is { } expected
            && !analysis.Compilation.ClassifyCommonConversion(method.ReturnType, expected).IsIdentity)
            problem = $"{where} returns {Display(method.ReturnType)}, not {Display(expected)}.";
        if (problem is not null)
            analysis.ReportDiagnostic(Diagnostic.Create(Descriptors.NotAUseCase, call.Arguments[0].Syntax.GetLocation(), problem));
    }

    /// <summary><c>UseCase&lt;TInput, TOutput&gt;</c> of the <c>Behavior&lt;TInput, TOutput&gt;</c> the call is converted to.</summary>
    private static INamedTypeSymbol? ExpectedUseCase(IInvocationOperation call, SpecGrammar grammar, INamedTypeSymbol useCase) =>
        call.Parent is IConversionOperation { Type: INamedTypeSymbol behavior } && grammar.IsBehavior(behavior)
            ? useCase.Construct(behavior.TypeArguments[0], behavior.TypeArguments[1])
            : null;

    private static string Display(ITypeSymbol type) => type.ToDisplayString(SymbolDisplayFormat.MinimallyQualifiedFormat);
}
