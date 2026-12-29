using Microsoft.CodeAnalysis;
using Microsoft.CodeAnalysis.CSharp;
using Microsoft.CodeAnalysis.Diagnostics;

namespace NoesisVision.TechToolkit.Tests;

/// <summary>Runs one analyzer on a program that compiles.</summary>
internal static class Analyzed
{
    private static readonly MetadataReference[] References =
    [
        .. ((string)AppContext.GetData("TRUSTED_PLATFORM_ASSEMBLIES")!).Split(Path.PathSeparator)
            .Select(path => MetadataReference.CreateFromFile(path)),
    ];

    public static async Task<IReadOnlyList<Diagnostic>> By(DiagnosticAnalyzer analyzer, string program)
    {
        var cancellation = TestContext.Current.CancellationToken;
        var compilation = CSharpCompilation.Create(
            "Shop",
            [CSharpSyntaxTree.ParseText(program, new CSharpParseOptions(LanguageVersion.CSharp14), cancellationToken: cancellation)],
            References,
            new CSharpCompilationOptions(OutputKind.DynamicallyLinkedLibrary, nullableContextOptions: NullableContextOptions.Enable));
        Assert.Empty(compilation.GetDiagnostics(cancellation).Where(diagnostic => diagnostic.Severity == DiagnosticSeverity.Error));

        return await compilation.WithAnalyzers([analyzer]).GetAnalyzerDiagnosticsAsync(cancellation);
    }

    /// <summary>The id of the problem and the code it is about.</summary>
    public static string Describe(Diagnostic problem) =>
        $"{problem.Id} at {problem.Location.SourceTree!.ToString()[problem.Location.SourceSpan.Start..problem.Location.SourceSpan.End]}";
}
