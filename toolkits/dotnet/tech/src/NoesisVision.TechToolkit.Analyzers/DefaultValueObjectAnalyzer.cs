using System;
using System.Collections.Immutable;
using System.Linq;
using Microsoft.CodeAnalysis;
using Microsoft.CodeAnalysis.Diagnostics;
using Microsoft.CodeAnalysis.Operations;
using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Analyzers;

/// <summary>
/// TECH101 on each expression that gives a value object struct without a call of its constructor. A struct without a
/// constructor that takes a value has nothing to skip.
/// </summary>
[DiagnosticAnalyzer(LanguageNames.CSharp)]
[InAdapter]
internal sealed class DefaultValueObjectAnalyzer : DiagnosticAnalyzer
{
    private const string ValueObjectAttribute = "NoesisVision.Annotations.Logical.ValueObjectAttribute";
    private const string ValueObjectInterface = "NoesisVision.TechToolkit.Domain.ValueObject`1";

    public override ImmutableArray<DiagnosticDescriptor> SupportedDiagnostics { get; } = [Descriptors.DefaultValueObject];

    public override void Initialize(AnalysisContext context)
    {
        context.ConfigureGeneratedCodeAnalysis(GeneratedCodeAnalysisFlags.None);
        context.EnableConcurrentExecution();
        context.RegisterCompilationStartAction(static start =>
        {
            var annotation = start.Compilation.GetTypeByMetadataName(ValueObjectAttribute);
            var contract = start.Compilation.GetTypeByMetadataName(ValueObjectInterface);
            if (annotation is null && contract is null) return;

            start.RegisterOperationAction(analysis =>
            {
                var operation = analysis.Operation;
                if (!operation.IsImplicit && SkipsTheConstructor(operation) && IsValueObjectStruct(operation.Type, annotation, contract))
                    analysis.ReportDiagnostic(Diagnostic.Create(
                        Descriptors.DefaultValueObject, operation.Syntax.GetLocation(), operation.Syntax.ToString(), operation.Type!.Name));
            }, OperationKind.DefaultValue, OperationKind.ObjectCreation, OperationKind.Invocation);
        });
    }

    private static bool SkipsTheConstructor(IOperation operation) => operation switch
    {
        IDefaultValueOperation value => !IsAnswerOfATryMethod(value) && !IsCompared(value),
        IObjectCreationOperation creation => creation.Constructor is null or { IsImplicitlyDeclared: true, Parameters.Length: 0 }
            && creation.Initializer is null or { Initializers.Length: 0 },
        IInvocationOperation { TargetMethod: var method } => GivesTheDefaultOfItsTypeParameter(method),
        _ => false,
    };

    // A method that returns a value object by its name has made that value itself. Find is also a common name of a method
    // that throws, so it needs the T? of List<T>.Find; Nullable<T>.GetValueOrDefault() returns a T.
    private static bool GivesTheDefaultOfItsTypeParameter(IMethodSymbol method) =>
        method.OriginalDefinition is { ReturnType: ITypeParameterSymbol, ReturnNullableAnnotation: var annotation }
        && (method.Name.EndsWith("OrDefault", StringComparison.Ordinal)
            || method.Name is "Find" or "FindLast" && annotation == NullableAnnotation.Annotated)
        && !method.Parameters.Any(parameter => parameter.Name == "defaultValue");

    private static bool IsAnswerOfATryMethod(IDefaultValueOperation value) =>
        UserOf(value) is ISimpleAssignmentOperation { Target: IParameterReferenceOperation { Parameter.RefKind: RefKind.Out } };

    private static bool IsCompared(IDefaultValueOperation value) =>
        UserOf(value) is IBinaryOperation { OperatorKind: BinaryOperatorKind.Equals or BinaryOperatorKind.NotEquals };

    private static IOperation? UserOf(IOperation value)
    {
        var user = value.Parent;
        while (user is IConversionOperation { IsImplicit: true })
            user = user.Parent;
        return user;
    }

    private static bool IsValueObjectStruct(ITypeSymbol? type, INamedTypeSymbol? annotation, INamedTypeSymbol? contract) =>
        type is INamedTypeSymbol { TypeKind: TypeKind.Struct } valueObject
        && valueObject.InstanceConstructors.Any(constructor => constructor.Parameters.Length > 0 )
        && (valueObject.GetAttributes().Any(attribute => SymbolEqualityComparer.Default.Equals(attribute.AttributeClass, annotation))
            || valueObject.AllInterfaces.Any(each => SymbolEqualityComparer.Default.Equals(each.OriginalDefinition, contract)));
}
