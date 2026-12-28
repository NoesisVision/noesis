using Microsoft.CodeAnalysis;
using Microsoft.CodeAnalysis.CSharp;
using NoesisVision.TechToolkit.Persistence.Generators;

namespace NoesisVision.TechToolkit.Persistence.Tests.PostgreSql.Support;

/// <summary>What the generator makes of a source. The errors are its own and those of the compiler in all the code.</summary>
internal sealed record Generation(IReadOnlyList<string> Errors, IReadOnlyList<(string Name, string Text)> Files)
{
    public static readonly CSharpParseOptions Options = new(LanguageVersion.CSharp14);

    public static Generation Of(string source)
    {
        var driver = CSharpGeneratorDriver.Create([new TableGenerator().AsSourceGenerator()], parseOptions: Options)
            .RunGeneratorsAndUpdateCompilation(Compile(source), out var compilation, out var reported, TestContext.Current.CancellationToken);

        return new(
            [
                .. reported.Concat(compilation.GetDiagnostics(TestContext.Current.CancellationToken))
                    .Where(diagnostic => diagnostic.Severity >= DiagnosticSeverity.Warning)
                    .Select(diagnostic => $"{diagnostic.Id} at {TextAt(diagnostic.Location, source)}: {diagnostic.GetMessage()}"),
            ],
            [.. driver.GetRunResult().Results.Single().GeneratedSources.Select(file => (file.HintName, file.SourceText.ToString()))]);
    }

    public static CSharpCompilation Compile(string source) => CSharpCompilation.Create(
        "Rows",
        [
            CSharpSyntaxTree.ParseText(source, Options, cancellationToken: TestContext.Current.CancellationToken),
            CSharpSyntaxTree.ParseText(
                "global using System; global using NoesisVision.TechToolkit.Persistence.PostgreSql;",
                Options,
                cancellationToken: TestContext.Current.CancellationToken),
        ],
        Compilation.References,
        new CSharpCompilationOptions(OutputKind.DynamicallyLinkedLibrary, nullableContextOptions: NullableContextOptions.Enable));

    private static string TextAt(Location location, string source) =>
        location.SourceSpan.End <= source.Length ? source[location.SourceSpan.Start..location.SourceSpan.End] : location.ToString();
}
