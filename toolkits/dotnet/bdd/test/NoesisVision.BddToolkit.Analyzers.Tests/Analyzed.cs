using System.Collections.Immutable;
using Microsoft.CodeAnalysis;

namespace NoesisVision.BddToolkit.Analyzers.Tests;

/// <summary>What the analyzers report on a compilation, and the errors of the compiler.</summary>
internal sealed record Analyzed(ImmutableArray<Diagnostic> Diagnostics, ImmutableArray<Diagnostic> Errors, IReadOnlyList<SyntaxTree> Trees)
{
    /// <summary>Each diagnostic as its id and message, in the order of the code.</summary>
    public string[] Reported => [.. Diagnostics
        .OrderBy(diagnostic => diagnostic.Location.SourceSpan.Start)
        .Select(diagnostic => $"{diagnostic.Id}: {diagnostic.GetMessage()}")];

    /// <summary>The code a diagnostic is reported at.</summary>
    public string[] At => [.. Diagnostics
        .OrderBy(diagnostic => diagnostic.Location.SourceSpan.Start)
        .Select(diagnostic => diagnostic.Location.SourceTree!.GetText().ToString(diagnostic.Location.SourceSpan))];
}
