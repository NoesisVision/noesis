using System.Collections.Immutable;
using System.Linq;
using Microsoft.CodeAnalysis;
using Microsoft.CodeAnalysis.Diagnostics;
using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Analyzers;

/// <summary>
/// TECH102 on each class and struct that wraps a single value and has the <c>ToString</c> of the compiler or the runtime.
/// An abstract class is left to the classes that derive from it.
/// </summary>
[DiagnosticAnalyzer(LanguageNames.CSharp)]
[InAdapter]
internal sealed class ValueObjectTextAnalyzer : DiagnosticAnalyzer
{
    private const string ValueObjectInterface = "NoesisVision.TechToolkit.Domain.ValueObject`1";

    public override ImmutableArray<DiagnosticDescriptor> SupportedDiagnostics { get; } = [Descriptors.ValueObjectWithoutText];

    public override void Initialize(AnalysisContext context)
    {
        context.ConfigureGeneratedCodeAnalysis(GeneratedCodeAnalysisFlags.None);
        context.EnableConcurrentExecution();
        context.RegisterCompilationStartAction(static start =>
        {
            if (start.Compilation.GetTypeByMetadataName(ValueObjectInterface) is not { } contract) return;

            start.RegisterSymbolAction(analysis =>
            {
                var type = (INamedTypeSymbol)analysis.Symbol;
                if (type is { TypeKind: TypeKind.Class or TypeKind.Struct, IsAbstract: false } && Implements(type, contract) && !HasWrittenText(type))
                    analysis.ReportDiagnostic(Diagnostic.Create(Descriptors.ValueObjectWithoutText, type.Locations[0], type.Name));
            }, SymbolKind.NamedType);
        });
    }

    private static bool Implements(INamedTypeSymbol type, INamedTypeSymbol contract) =>
        type.AllInterfaces.Any(each => SymbolEqualityComparer.Default.Equals(each.OriginalDefinition, contract));

    // The compiler writes one into each record, also when the base record has one, unless that one is sealed.
    private static bool HasWrittenText(INamedTypeSymbol type)
    {
        for (var owner = type; owner is { SpecialType: not (SpecialType.System_Object or SpecialType.System_ValueType) }; owner = owner.BaseType)
        {
            var text = owner.GetMembers(nameof(ToString)).OfType<IMethodSymbol>()
                .FirstOrDefault(method => method is { IsOverride: true, Parameters.Length: 0 });
            if (text is not null)
                return !text.IsImplicitlyDeclared;
        }

        return false;
    }
}
