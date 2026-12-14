using System.Collections.Immutable;
using Microsoft.CodeAnalysis;
using Microsoft.CodeAnalysis.CSharp;
using Microsoft.CodeAnalysis.Diagnostics;

namespace NoesisVision.BddToolkit.Analyzers.Tests;

/// <summary>Compiles specs with the toolkits and runs the analyzers on them.</summary>
internal static class Analysis
{
    private const string GlobalUsings = """
        global using System;
        global using System.Collections.Generic;
        global using System.Linq;
        global using System.Threading.Tasks;
        global using System.Text;
        global using static System.Math;
        """;

    private static readonly ImmutableArray<DiagnosticAnalyzer> Analyzers = [new SpecAnalyzer()];

    /// <summary>The assemblies of this test: the runtime, the toolkits, the annotations and xunit.</summary>
    private static readonly MetadataReference[] References =
    [
        .. ((string)AppContext.GetData("TRUSTED_PLATFORM_ASSEMBLIES")!).Split(Path.PathSeparator)
            .Select(path => MetadataReference.CreateFromFile(path)),
    ];

    /// <summary>The assemblies of the runtime alone, without the toolkits and the annotations.</summary>
    private static readonly MetadataReference[] RuntimeReferences =
    [
        .. References.Where(reference => !Path.GetFileName(reference.Display!).StartsWith("NoesisVision.", StringComparison.Ordinal)),
    ];

    /// <summary>
    /// The diagnostics of the analyzers on sources of one compilation, with the compiler's errors.
    /// It references the compilations given, as a project references the projects of its solution.
    /// An analyzer that throws fails the test.
    /// </summary>
    public static Task<Analyzed> Run((string Path, string Text)[] sources, params Compilation[] referenced) =>
        Run(Compile("Specs", sources, [.. referenced.Select(each => each.ToMetadataReference())]));

    /// <summary>The diagnostics of the analyzers on sources compiled without the toolkits.</summary>
    public static Task<Analyzed> RunWithoutToolkits(params (string Path, string Text)[] sources) =>
        Run(Compile("Specs", sources, toolkits: false));

    /// <summary>A compilation of the sources, with the usings of a project of the SDK.</summary>
    public static CSharpCompilation Compile(string name, IEnumerable<(string Path, string Text)> sources,
        IEnumerable<MetadataReference>? references = null, bool toolkits = true) =>
        CSharpCompilation.Create(name,
            sources.Append((Path: "GlobalUsings.cs", Text: GlobalUsings))
                .Select(source => CSharpSyntaxTree.ParseText(source.Text, new CSharpParseOptions(LanguageVersion.Preview), source.Path)),
            [.. toolkits ? References : RuntimeReferences, .. references ?? []],
            new CSharpCompilationOptions(OutputKind.DynamicallyLinkedLibrary, nullableContextOptions: NullableContextOptions.Enable));

    private static async Task<Analyzed> Run(CSharpCompilation compilation)
    {
        var diagnostics = await compilation.WithAnalyzers(Analyzers)
            .GetAnalyzerDiagnosticsAsync(TestContext.Current.CancellationToken);
        Assert.DoesNotContain(diagnostics, diagnostic => diagnostic.Id == "AD0001");
        return new Analyzed(diagnostics, compilation.GetDiagnostics(TestContext.Current.CancellationToken)
            .Where(diagnostic => diagnostic.Severity == DiagnosticSeverity.Error).ToImmutableArray(), [.. compilation.SyntaxTrees]);
    }

    /// <summary>One spec file, with the usings a spec has.</summary>
    public static Task<Analyzed> Spec(string code) => Run([("Spec.cs", Support.Usings + code)]);
}
