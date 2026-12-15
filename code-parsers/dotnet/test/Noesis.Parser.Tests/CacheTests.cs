using Noesis.Parser.CSharp;
using Noesis.Parser.CSharp.Caching;
using Noesis.Parser.CSharp.Loading;
using Noesis.Parser.Model;
using Noesis.Parser.Tests.Infrastructure;

namespace Noesis.Parser.Tests;

public sealed class CacheTests : IAsyncLifetime
{
    private readonly string _root = Path.Combine(Path.GetTempPath(), "noesis-parser-tests", Guid.NewGuid().ToString("N"));
    private string Fixtures => Path.Combine(_root, "fixtures");
    private string Cache => Path.Combine(_root, "cache");
    private string MainFile => Path.Combine(Fixtures, "CSharpSyntax", "Program.cs");
    private string OtherFile => Path.Combine(Fixtures, "CSharpSyntax.OtherProject", "TypesFromOtherProject.cs");
    private string MainCacheDirectory => Path.Combine(Cache, "CSharpSyntax");

    private static readonly NodeId Main = new("A:CSharpSyntax");
    private static readonly NodeId Other = new("A:CSharpSyntax.OtherProject");
    private static readonly NodeId Library = new("A:CSharpSyntax.LibraryWithoutBlocks");
    private static readonly NodeId TransitiveLibrary = new("A:CSharpSyntax.TransitiveLibrary");
    private static readonly NodeId UnitWithoutModules = new("A:CSharpSyntax.UnitWithoutModules");
    private static readonly NodeId UnreferencedExecutable = new("A:CSharpSyntax.UnreferencedExecutable");
    private static readonly NodeId[] Everything = [Library, TransitiveLibrary, UnitWithoutModules, UnreferencedExecutable, Other, Main];
    private static readonly NodeId[] EverythingButMain = [Library, TransitiveLibrary, UnitWithoutModules, UnreferencedExecutable, Other];
    private static readonly NodeId[] EverythingButOtherAndMain = [Library, TransitiveLibrary, UnitWithoutModules, UnreferencedExecutable];

    public ValueTask InitializeAsync()
    {
        CopyWithoutBinaries(RepositoryPaths.FixturesDirectory, Fixtures);
        return ValueTask.CompletedTask;
    }

    public ValueTask DisposeAsync()
    {
        if (Directory.Exists(_root)) Directory.Delete(_root, recursive: true);
        return ValueTask.CompletedTask;
    }

    [Fact]
    public async Task TheCacheServesUnchangedProjectsAndKeepsARingOfThree()
    {
        var first = await Parse();
        Assert.Empty(first.CachedArtifacts);
        Assert.Equal(ParseExitCode.Success, first.ExitCode);

        var second = await Parse();
        Assert.Equal(Everything, second.CachedArtifacts);
        foreach (var (artifact, model) in second.Manifest.Artifacts.Zip(second.Models))
            Assert.Equal(CodeModelJson.Serialize(first.Model(model.Artifact.Name)), await File.ReadAllTextAsync(Path.Combine(second.OutputDirectory, artifact.File), TestContext.Current.CancellationToken));

        var otherOriginal = await File.ReadAllTextAsync(OtherFile, TestContext.Current.CancellationToken);
        await File.WriteAllTextAsync(OtherFile, otherOriginal + "\n// cache test: other edited\n", TestContext.Current.CancellationToken);
        Assert.Equal(EverythingButOtherAndMain, (await Parse()).CachedArtifacts);

        var mainOriginal = await File.ReadAllTextAsync(MainFile, TestContext.Current.CancellationToken);
        await Edit(1);
        Assert.Equal(EverythingButMain, (await Parse()).CachedArtifacts);

        await File.WriteAllTextAsync(MainFile, mainOriginal, TestContext.Current.CancellationToken);
        Assert.Equal(Everything, (await Parse()).CachedArtifacts);
        Assert.Equal(3, Entries(MainCacheDirectory).Count);

        await Edit(2);
        await Parse();
        await Edit(3);
        await Parse();
        Assert.Equal(3, Entries(MainCacheDirectory).Count);
        await File.WriteAllTextAsync(MainFile, mainOriginal, TestContext.Current.CancellationToken);
        Assert.Equal(Everything, (await Parse()).CachedArtifacts);

        await Edit(4);
        await Parse();
        await Edit(5);
        await Parse();
        await Edit(6);
        await Parse();
        Assert.Equal(3, Entries(MainCacheDirectory).Count);
        await File.WriteAllTextAsync(MainFile, mainOriginal, TestContext.Current.CancellationToken);
        Assert.Equal(EverythingButMain, (await Parse()).CachedArtifacts);

        var stale = Path.Combine(Cache, "Gone.Project");
        Directory.CreateDirectory(stale);
        await Parse(projects: ["CSharpSyntax"]);
        Assert.True(Directory.Exists(stale));
        await Parse();
        Assert.False(Directory.Exists(stale));
        Assert.True(Directory.Exists(MainCacheDirectory));
    }

    [Fact]
    public async Task TheKeyChangesWithTheInputsItNames()
    {
        var request = Request();
        using var solution = await new SolutionLoader(request, ParseLog.Silent).LoadAsync(TestContext.Current.CancellationToken);
        var names = solution.Projects.Select(project => project.AssemblyName).ToHashSet(StringComparer.Ordinal);
        var main = solution.Projects.Single(project => project.AssemblyName == "CSharpSyntax");
        var other = solution.Projects.Single(project => project.AssemblyName == "CSharpSyntax.OtherProject");

        var keys = new CacheKeys(request, names, solution.ProblemsOf);
        var mainKey = await keys.KeyOf(main, TestContext.Current.CancellationToken);
        var otherKey = await keys.KeyOf(other, TestContext.Current.CancellationToken);
        Assert.Equal(mainKey, await keys.KeyOf(main, TestContext.Current.CancellationToken));
        Assert.NotEqual(mainKey, otherKey);

        var text = await keys.CanonicalTextOf(main, TestContext.Current.CancellationToken);
        Assert.Contains($"project-ref CSharpSyntax.OtherProject {otherKey}", text);
        Assert.Contains("document CSharpSyntax/Program.cs ", text);
        Assert.Contains("source-assemblies CSharpSyntax;CSharpSyntax.LibraryWithoutBlocks;CSharpSyntax.OtherProject;CSharpSyntax.TransitiveLibrary;CSharpSyntax.UnitWithoutModules;CSharpSyntax.UnreferencedExecutable", text);
        Assert.Contains("configuration Debug", text);

        var release = new CacheKeys(request with { Configuration = "Release" }, names, solution.ProblemsOf);
        Assert.NotEqual(mainKey, await release.KeyOf(main, TestContext.Current.CancellationToken));

        var fewerSources = new CacheKeys(request, new HashSet<string>(["CSharpSyntax"], StringComparer.Ordinal), solution.ProblemsOf);
        Assert.NotEqual(mainKey, await fewerSources.KeyOf(main, TestContext.Current.CancellationToken));
    }

    private async Task<ParseResult> Parse(IReadOnlyList<string>? projects = null)
    {
        var output = Path.Combine(_root, "out", Guid.NewGuid().ToString("N"));
        var request = Request() with { OutputDirectory = output, CacheDirectory = Cache, Projects = projects ?? [] };
        return await CSharpParser.ParseAsync(request, ParseLog.Silent, TestContext.Current.CancellationToken);
    }

    private ParseRequest Request() => new()
    {
        Inputs = [Path.Combine(Fixtures, "CSharpSyntax.slnx")],
        RepositoryRoot = Fixtures,
        OutputDirectory = Path.Combine(_root, "out"),
        RepositoryName = "cache-test",
        Revision = "r1",
        NoRestore = true,
    };

    private Task Edit(int number) => File.AppendAllTextAsync(MainFile, $"\n// cache test: edit {number}\n", TestContext.Current.CancellationToken);

    private static List<string> Entries(string artifactDirectory) =>
        Directory.GetFiles(artifactDirectory, "*.code-model.json.gz").ToList();

    private static void CopyWithoutBinaries(string source, string target)
    {
        Directory.CreateDirectory(target);
        foreach (var file in Directory.EnumerateFiles(source))
            File.Copy(file, Path.Combine(target, Path.GetFileName(file)));
        foreach (var directory in Directory.EnumerateDirectories(source))
        {
            var name = Path.GetFileName(directory);
            if (name is "bin") continue;
            CopyWithoutBinaries(directory, Path.Combine(target, name));
        }
    }
}
