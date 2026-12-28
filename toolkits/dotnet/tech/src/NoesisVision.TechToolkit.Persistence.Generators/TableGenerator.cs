using System.Linq;
using Microsoft.CodeAnalysis;
using Microsoft.CodeAnalysis.CSharp.Syntax;
using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Persistence.Generators;

[Generator(LanguageNames.CSharp)]
[TechnicalService]
internal sealed class TableGenerator : IIncrementalGenerator
{
    public const string RowsStep = "Rows";

    private const string TableAttribute = "NoesisVision.TechToolkit.Persistence.PostgreSql.TableAttribute";

    public void Initialize(IncrementalGeneratorInitializationContext context)
    {
        var rows = context.SyntaxProvider
            .ForAttributeWithMetadataName(
                TableAttribute,
                static (node, _) => node is TypeDeclarationSyntax,
                static (row, _) => Generate(row))
            .WithTrackingName(RowsStep);

        context.RegisterSourceOutput(rows, static (output, generated) =>
        {
            if (generated.Mistake is { } mistake)
                output.ReportDiagnostic(Diagnostic.Create(Descriptors.RowOfATable, mistake.Location, mistake.Text));
            else if (generated.Source is { } source)
                output.AddSource(generated.FileName, source);
        });
    }

    private static GeneratedTable Generate(GeneratorAttributeSyntaxContext context)
    {
        var row = (INamedTypeSymbol)context.TargetSymbol;
        var declaration = (TypeDeclarationSyntax)context.TargetNode;
        if (RowTypes.MistakeIn(row) is { } mistake)
            return new(Mistake: new(mistake, declaration.Identifier));

        return context.Attributes[0].ConstructorArguments.FirstOrDefault().Value is string table
            ? new(TableSource.FileNameOf(row), TableSource.Of(row, table))
            : default;
    }
}
