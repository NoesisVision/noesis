using System.Collections.Immutable;
using Microsoft.CodeAnalysis;

namespace NoesisVision.BddToolkit.Analyzers.Tests;

internal sealed record Analyzed(ImmutableArray<Diagnostic> Diagnostics, ImmutableArray<Diagnostic> Errors, IReadOnlyList<SyntaxTree> Trees)
{
    public string[] Reported => [.. Diagnostics
        .OrderBy(diagnostic => diagnostic.Location.SourceSpan.Start)
        .Select(diagnostic => $"{diagnostic.Id}: {diagnostic.GetMessage()}")];

    public string[] At => [.. Diagnostics
        .OrderBy(diagnostic => diagnostic.Location.SourceSpan.Start)
        .Select(diagnostic => diagnostic.Location.SourceTree!.GetText().ToString(diagnostic.Location.SourceSpan))];
}
