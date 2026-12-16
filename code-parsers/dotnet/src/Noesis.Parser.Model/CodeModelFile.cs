namespace Noesis.Parser.Model;

/// <summary>One artifact: its declarations (sorted by id), edges (sorted by kind, from, target, location), stubs and what its specs declare.</summary>
public sealed record CodeModelFile(
    int SchemaVersion,
    Generator Generator,
    ArtifactNode Artifact,
    IReadOnlyList<DeclarationNode> Nodes,
    IReadOnlyList<Edge> Edges,
    IReadOnlyList<StubNode> Stubs,
    SpecsSection Specs,
    IReadOnlyList<Diagnostic> Diagnostics)
{
    public static CodeModelFile Sorted(Generator generator, ArtifactNode artifact, IEnumerable<DeclarationNode> nodes, IEnumerable<Edge> edges, IEnumerable<StubNode> stubs, SpecsSection specs, IEnumerable<Diagnostic> diagnostics) =>
        new(
            ParseManifest.CurrentSchemaVersion,
            generator,
            artifact,
            nodes.OrderBy(node => node.Id).ToArray(),
            edges.Order(Comparer<Edge>.Create(EdgeOrdering.Compare)).ToArray(),
            stubs.OrderBy(stub => stub.Id).ToArray(),
            specs,
            diagnostics.OrderBy(diagnostic => diagnostic.Location, Comparer<SourceSpan?>.Create(CompareLocations)).ThenBy(diagnostic => diagnostic.Code, StringComparer.Ordinal).ThenBy(diagnostic => diagnostic.Message, StringComparer.Ordinal).ToArray());

    private static int CompareLocations(SourceSpan? left, SourceSpan? right) =>
        left is null ? (right is null ? 0 : -1) : right is null ? 1 : left.CompareTo(right);
}