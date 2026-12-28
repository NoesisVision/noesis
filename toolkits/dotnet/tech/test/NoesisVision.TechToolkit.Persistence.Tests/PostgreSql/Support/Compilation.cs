using Microsoft.CodeAnalysis;
using Microsoft.CodeAnalysis.CSharp;

namespace NoesisVision.TechToolkit.Persistence.Tests.PostgreSql.Support;

internal static class Compilation
{
    private static readonly MetadataReference[] References =
    [
        .. ((string)AppContext.GetData("TRUSTED_PLATFORM_ASSEMBLIES")!).Split(Path.PathSeparator)
            .Select(path => MetadataReference.CreateFromFile(path)),
    ];

    public static string[] ErrorsOf(string expression) =>
    [
        .. CSharpCompilation.Create(
                "Statements",
                [CSharpSyntaxTree.ParseText(Program(expression), new CSharpParseOptions(LanguageVersion.CSharp14), cancellationToken: TestContext.Current.CancellationToken)],
                References,
                new CSharpCompilationOptions(OutputKind.DynamicallyLinkedLibrary, nullableContextOptions: NullableContextOptions.Enable))
            .GetDiagnostics(TestContext.Current.CancellationToken)
            .Where(diagnostic => diagnostic.Severity >= DiagnosticSeverity.Warning)
            .Select(diagnostic => diagnostic.Id)
            .Distinct(),
    ];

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
