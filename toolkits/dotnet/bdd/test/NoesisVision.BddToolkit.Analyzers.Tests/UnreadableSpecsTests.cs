using System.Text.RegularExpressions;
using Microsoft.CodeAnalysis;
using Microsoft.CodeAnalysis.CSharp.Syntax;

namespace NoesisVision.BddToolkit.Analyzers.Tests;

/// <summary>
/// The unreadable shapes of the C# parser's fixture: each member that the parser reports with an
/// NS20xx warning is reported by the analyzers, so the two cannot drift. The readable specs of
/// the fixture are reported by none.
/// </summary>
public sealed partial class UnreadableSpecsTests
{
    private const string Fixtures = "code-parsers/dotnet/test/fixtures";

    /// <summary>The rule of the analyzers for each warning of the parser; none for a test that is no xunit test (NS2010, NS2013).</summary>
    private static readonly Dictionary<string, string> RuleOf = new()
    {
        ["NS2001"] = "BDD101",
        ["NS2011"] = "BDD101",
        ["NS2012"] = "BDD101",
        ["NS2003"] = "BDD102",
        ["NS2004"] = "BDD102",
        ["NS2005"] = "BDD102",
        ["NS2007"] = "BDD102",
        ["NS2009"] = "BDD102",
        ["NS2002"] = "BDD103",
        ["NS2008"] = "BDD104",
        ["NS2006"] = "BDD105",
    };

    [Fact]
    public async Task EachUnreadableShapeOfTheParsersFixtureIsReportedByItsRule()
    {
        var analyzed = await FixtureAnalyzed();
        var tree = analyzed.Trees.Single(each => each.FilePath.EndsWith("UnreadableSpecs.cs"));

        Assert.Empty(analyzed.Result.Errors.Select(error => error.ToString()));
        var members = (await tree.GetRootAsync(TestContext.Current.CancellationToken)).DescendantNodes()
            .OfType<MemberDeclarationSyntax>().Where(member => member is not (BaseTypeDeclarationSyntax or BaseNamespaceDeclarationSyntax)).ToList();
        Assert.NotEmpty(members);
        List<string> mismatches = [];
        foreach (var member in members)
        {
            var expected = Warnings().Matches(member.GetLeadingTrivia().ToFullString())
                .Select(warning => RuleOf.GetValueOrDefault(warning.Value)).OfType<string>().Distinct().Order();
            var reported = analyzed.Result.Diagnostics
                .Where(diagnostic => diagnostic.Location.SourceTree == tree && member.Span.Contains(diagnostic.Location.SourceSpan))
                .Select(diagnostic => diagnostic.Id).Distinct().Order();
            if (!expected.SequenceEqual(reported))
                mismatches.Add($"{Name(member)}: expected [{string.Join(", ", expected)}], reported [{string.Join(", ", reported)}]");
        }

        Assert.Empty(mismatches);
    }

    [Fact]
    public async Task TheReadableSpecsOfTheParsersFixtureAreAccepted()
    {
        var analyzed = await FixtureAnalyzed();

        Assert.Empty(analyzed.Result.Errors.Select(error => error.ToString()));
        // The one given name the fixture keeps that is no element name, for the scan to replace.
        Assert.Equal(["SpecDeclarations.cs:24 BDD105 The name \"Settings.are read\" is no element name: it is empty, padded with whitespace, or has '.' or '|'."],
            analyzed.Result.Diagnostics
            .Where(diagnostic => !diagnostic.Location.SourceTree!.FilePath.EndsWith("UnreadableSpecs.cs"))
            .Select(diagnostic => $"{Path.GetFileName(diagnostic.Location.SourceTree!.FilePath)}:{diagnostic.Location.GetLineSpan().StartLinePosition.Line + 1} {diagnostic.Id} {diagnostic.GetMessage()}"));
    }

    /// <summary>
    /// The specs of the fixture with the code they name, its behaviors, blocks and invocations, and
    /// the other project of the fixture, which declares a rule and a behavior a spec names. Its
    /// unions are left out: they need a compiler newer than the analyzers'.
    /// </summary>
    private static async Task<(Analyzed Result, IReadOnlyList<SyntaxTree> Trees)> FixtureAnalyzed()
    {
        var fixtures = Path.Combine(RepositoryRoot(), Fixtures);
        var otherProject = Analysis.Compile("CSharpSyntax.OtherProject", SourcesIn(Path.Combine(fixtures, "CSharpSyntax.OtherProject")));
        var projection = Path.Combine(fixtures, "CSharpSyntax", "Projection");
        var result = await Analysis.Run(
            [.. new[] { "Specs", "Behaviors", "Blocks", "Invocations", "ExcludedNamespace" }.SelectMany(folder => SourcesIn(Path.Combine(projection, folder)))],
            otherProject);
        return (result, result.Trees);
    }

    private static IEnumerable<(string Path, string Text)> SourcesIn(string directory) =>
        Directory.EnumerateFiles(directory, "*.cs", SearchOption.AllDirectories)
            .Where(path => !path.Contains($"{Path.DirectorySeparatorChar}obj{Path.DirectorySeparatorChar}"))
            .Order()
            .Select(path => (path, File.ReadAllText(path)));

    private static string RepositoryRoot()
    {
        for (var directory = new DirectoryInfo(AppContext.BaseDirectory); directory is not null; directory = directory.Parent)
            if (Directory.Exists(Path.Combine(directory.FullName, Fixtures)))
                return directory.FullName;
        throw new DirectoryNotFoundException($"No {Fixtures} above {AppContext.BaseDirectory}.");
    }

    private static string Name(MemberDeclarationSyntax member) => member switch
    {
        MethodDeclarationSyntax method => method.Identifier.Text,
        PropertyDeclarationSyntax property => property.Identifier.Text,
        FieldDeclarationSyntax field => field.Declaration.Variables[0].Identifier.Text,
        _ => member.Kind().ToString(),
    };

    [GeneratedRegex(@"NS20\d\d")]
    private static partial Regex Warnings();
}
