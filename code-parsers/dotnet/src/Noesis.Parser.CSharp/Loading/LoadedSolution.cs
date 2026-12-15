using Microsoft.CodeAnalysis;
using Microsoft.CodeAnalysis.MSBuild;
using Diagnostic = Noesis.Parser.Model.Diagnostic;

namespace Noesis.Parser.CSharp.Loading;

internal sealed record LoadedSolution(MSBuildWorkspace Workspace, IReadOnlyList<Project> Projects, IReadOnlyList<WorkspaceProblem> Problems) : IDisposable
{
    public IEnumerable<Diagnostic> SolutionProblems =>
        Problems.Where(problem => problem.ProjectFile is null).Select(problem => problem.Diagnostic);

    public IReadOnlyList<Diagnostic> ProblemsOf(Project project) =>
        Problems.Where(problem => problem.ProjectFile is not null && project.FilePath is not null && SamePath(problem.ProjectFile, project.FilePath))
            .Select(problem => problem.Diagnostic)
            .ToArray();

    private static bool SamePath(string left, string right) =>
        string.Equals(Path.GetFullPath(left), Path.GetFullPath(right), StringComparison.OrdinalIgnoreCase);

    public void Dispose() => Workspace.Dispose();
}