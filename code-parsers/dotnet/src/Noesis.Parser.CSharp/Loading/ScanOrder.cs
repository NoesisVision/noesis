namespace Noesis.Parser.CSharp.Loading;

internal sealed record ScannedProject(string File, string Name, string RelativePath, IReadOnlyCollection<string> References);

internal static class ScanOrder
{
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
