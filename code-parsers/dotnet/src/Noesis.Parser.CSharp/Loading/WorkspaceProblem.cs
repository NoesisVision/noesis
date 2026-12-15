using Noesis.Parser.Model;

namespace Noesis.Parser.CSharp.Loading;

internal sealed record WorkspaceProblem(Diagnostic Diagnostic, string? ProjectFile);