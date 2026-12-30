using Microsoft.CodeAnalysis;
using Microsoft.CodeAnalysis.CSharp;
using Microsoft.CodeAnalysis.Diagnostics;
using NoesisVision.TechToolkit.Persistence.Generators;

namespace NoesisVision.TechToolkit.Persistence.Tests.PostgreSql.Support;

internal static class Compilation
{
    public static readonly MetadataReference[] References =
    [
        .. ((string)AppContext.GetData("TRUSTED_PLATFORM_ASSEMBLIES")!).Split(Path.PathSeparator)
            .Select(path => MetadataReference.CreateFromFile(path)),
    ];

    public static string[] ErrorsOf(string expression) =>
    [
        .. Of(expression)
            .GetDiagnostics(TestContext.Current.CancellationToken)
            .Where(diagnostic => diagnostic.Severity >= DiagnosticSeverity.Warning)
            .Select(diagnostic => diagnostic.Id)
            .Distinct(),
    ];

    /// <summary>What the analyzers report, each with the text it stands at.</summary>
    public static async Task<string[]> ProblemsOf(string expression)
    {
        Assert.Empty(ErrorsOf(expression));
        var problems = await Of(expression)
            .WithAnalyzers([new ConstantsAnalyzer(), new ConditionsAnalyzer()])
            .GetAnalyzerDiagnosticsAsync(TestContext.Current.CancellationToken);

        return [.. problems.Select(problem =>
            $"{problem.Id} at {problem.Location.SourceTree!.ToString()[problem.Location.SourceSpan.Start..problem.Location.SourceSpan.End]}")];
    }

    private static CSharpCompilation Of(string expression) => CSharpCompilation.Create(
        "Statements",
        [CSharpSyntaxTree.ParseText(Program(expression), new CSharpParseOptions(LanguageVersion.CSharp14), cancellationToken: TestContext.Current.CancellationToken)],
        References,
        new CSharpCompilationOptions(OutputKind.DynamicallyLinkedLibrary, nullableContextOptions: NullableContextOptions.Enable));

    private static string Program(string expression) => $$"""
        using System;
        using NodaTime;
        using NoesisVision.TechToolkit.Persistence.PostgreSql;
        using NoesisVision.TechToolkit.Persistence.Tests.PostgreSql.Support;
        using static NoesisVision.TechToolkit.Persistence.PostgreSql.Sql;

        public static class Program
        {
            public static object Run(Clients c, Orders o, OrderItems i, Stock s, Deliveries d, string input) => {{expression}};
        }
        """;
}
