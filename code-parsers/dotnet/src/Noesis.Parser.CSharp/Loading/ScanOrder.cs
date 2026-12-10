namespace Noesis.Parser.CSharp.Loading;

/// <summary>A project file as the scan order sees it: <paramref name="RelativePath"/> is relative to the repository root, with `/` separators; <paramref name="References"/> are the project files it references directly.</summary>
internal sealed record ScannedProject(string File, string Name, string RelativePath, IReadOnlyCollection<string> References);

/// <summary>
/// The order the manifest lists projects in: fewest transitive dependencies first, then by name, then by relative path.
/// A project has more transitive dependencies than any project it references, so every project comes after those it
/// depends on, and the order is the same on every run and every machine.
/// </summary>
internal static class ScanOrder
{
    /// <param name="selected">The project files to order.</param>
    /// <param name="all">Every project file of the solution, selected or not: a dependency may pass through a project that is not selected.</param>
    public static IReadOnlyList<ScannedProject> Of(IEnumerable<ScannedProject> selected, IEnumerable<ScannedProject> all)
    {
        var references = all.ToDictionary(project => project.File, project => project.References, StringComparer.OrdinalIgnoreCase);
        return selected
            .OrderBy(project => TransitiveDependencies(project.File, references).Count)
            .ThenBy(project => project.Name, StringComparer.Ordinal)
            .ThenBy(project => project.RelativePath, StringComparer.Ordinal)
            .ToArray();
    }

    private static HashSet<string> TransitiveDependencies(string file, Dictionary<string, IReadOnlyCollection<string>> references)
    {
        var reached = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        var pending = new Stack<string>([file]);
        while (pending.Count > 0)
            foreach (var reference in references.GetValueOrDefault(pending.Pop(), []))
                if (reached.Add(reference)) pending.Push(reference);
        return reached;
    }
}
