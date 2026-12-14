using Noesis.Parser.CSharp;
using Noesis.Parser.Model;
using Noesis.Parser.Tests.Infrastructure;

namespace Noesis.Parser.Tests;

public class ManifestAndArtifactTests(ParsedFixture parsed)
{
    private const string Main = "A:CSharpSyntax";
    private const string Other = "A:CSharpSyntax.OtherProject";
    private const string Library = "A:CSharpSyntax.LibraryWithoutBlocks";
    private const string TransitiveLibrary = "A:CSharpSyntax.TransitiveLibrary";
    private const string UnitWithoutModules = "A:CSharpSyntax.UnitWithoutModules";
    private const string UnreferencedExecutable = "A:CSharpSyntax.UnreferencedExecutable";
    private const string BddToolkit = "A:NoesisVision.BddToolkit@1.0.0.0";
    private const string TechToolkit = "A:NoesisVision.TechToolkit@1.0.0.0";

    [Fact]
    public void ParseSucceedsAndWritesEveryFileTheManifestLists()
    {
        Assert.Equal(ParseExitCode.Success, parsed.Result.ExitCode);
        Assert.True(File.Exists(parsed.Result.ManifestPath));
        foreach (var artifact in parsed.Result.Manifest.Artifacts)
            Assert.True(File.Exists(Path.Combine(parsed.OutputDirectory, artifact.File)), artifact.File);
    }

    [Fact]
    public void ManifestCarriesSchemaRepositoryAndRootRelativeToTheRepository()
    {
        var manifest = parsed.Result.Manifest;
        Assert.Equal(2, manifest.SchemaVersion);
        Assert.Equal(Language.CSharp, manifest.Language);
        Assert.Equal("noesis-parse-csharp", manifest.Generator.Name);
        Assert.Equal("noesis", manifest.Repository.Name);
        Assert.Equal("0123456789abcdef", manifest.Repository.Revision);
        Assert.Equal("code-parsers/dotnet/test/fixtures/CSharpSyntax.slnx", manifest.Root);
        Assert.Empty(manifest.Diagnostics);
    }

    [Fact]
    public void ManifestListsArtifactsInDependencyOrder()
    {
        var artifacts = parsed.Result.Manifest.Artifacts;
        Assert.Equal([Library, TransitiveLibrary, UnitWithoutModules, UnreferencedExecutable, Other, Main], artifacts.Select(artifact => artifact.Id.Value));
        Assert.Equal("code-model/csharp/CSharpSyntax.LibraryWithoutBlocks.code-model.json", artifacts[0].File);
        Assert.Equal("code-model/csharp/CSharpSyntax.OtherProject.code-model.json", artifacts[4].File);
        Assert.Equal("code-model/csharp/CSharpSyntax.code-model.json", artifacts[5].File);
    }

    [Fact]
    public void ModelFilesCarrySchemaVersionAndNoCompilerDiagnosticsForCleanFixtures()
    {
        foreach (var model in parsed.Result.Models)
        {
            Assert.Equal(2, model.SchemaVersion);
            Assert.DoesNotContain(model.Diagnostics, diagnostic => diagnostic.Source == DiagnosticSource.Compiler);
        }
    }

    [Fact]
    public void MainArtifactDescribesTheExecutableProject()
    {
        var artifact = parsed.Main.Artifact;
        Assert.Equal(Main, artifact.Id.Value);
        Assert.Equal(ArtifactKind.Source, artifact.Kind);
        Assert.Equal("CSharpSyntax", artifact.Name);
        Assert.Equal("1.0.0.0", artifact.Version);
        Assert.Equal("code-parsers/dotnet/test/fixtures/CSharpSyntax", artifact.RootDirectory);
        Assert.Equal("net11.0", artifact.Target);
        Assert.True(artifact.Executable);
        Assert.Equal("CSharpSyntax", artifact.LanguageSpecific["csharp.projectName"]);
        Assert.Equal("code-parsers/dotnet/test/fixtures/CSharpSyntax/CSharpSyntax.csproj", artifact.LanguageSpecific["csharp.projectFile"]);
        Assert.Equal("CSharpSyntax", artifact.LanguageSpecific["csharp.rootNamespace"]);
        Assert.Equal("ConsoleApplication", artifact.LanguageSpecific["csharp.outputKind"]);
    }

    [Fact]
    public void OtherArtifactIsALibraryWithAssemblyLevelAnnotations()
    {
        var artifact = parsed.Other.Artifact;
        Assert.False(artifact.Executable);
        Assert.Equal("DynamicallyLinkedLibrary", artifact.LanguageSpecific["csharp.outputKind"]);
        var internalsVisibleTo = Assert.Single(artifact.Annotations, annotation => annotation.Type.Canonical == "System.Runtime.CompilerServices.InternalsVisibleToAttribute");
        var argument = Assert.Single(internalsVisibleTo.Arguments);
        Assert.Equal("assemblyName", argument.Name);
        Assert.True(argument.Positional);
        Assert.Equal("\"CSharpSyntax\"", Assert.IsType<LiteralAnnotationValue>(argument.Value).Text);
        Assert.Contains(parsed.Main.Artifact.Annotations, annotation => annotation.Type.Canonical == "System.Runtime.Versioning.TargetFrameworkAttribute");
    }

    [Fact]
    public void DependenciesTellSourceLibraryAndPlatformApart()
    {
        var dependencies = parsed.Main.Artifact.Dependencies;
        var other = Assert.Single(dependencies, dependency => dependency.Id.Value == Other);
        Assert.Equal(ArtifactKind.Source, other.Kind);
        Assert.Null(other.Package);

        var nodaTime = Assert.Single(dependencies, dependency => dependency.Id.Value == "A:NodaTime@3.3.2.0");
        Assert.Equal(ArtifactKind.Library, nodaTime.Kind);
        Assert.Equal(new PackageReference("NodaTime", "3.3.2"), nodaTime.Package);

        var annotations = Assert.Single(dependencies, dependency => dependency.Id.Value.StartsWith("A:JetBrains.Annotations@", StringComparison.Ordinal));
        Assert.Equal(new PackageReference("JetBrains.Annotations", "2025.2.4"), annotations.Package);

        var runtime = Assert.Single(dependencies, dependency => dependency.Id.Value == "A:System.Runtime@11.0.0.0");
        Assert.Equal(ArtifactKind.Platform, runtime.Kind);
        Assert.Null(runtime.Package);
        Assert.Equal(dependencies.OrderBy(dependency => dependency.Id).Select(dependency => dependency.Id), dependencies.Select(dependency => dependency.Id));
    }

    [Fact]
    public void OtherArtifactDependsOnItsProjectReferenceTheAnnotationsLibraryAndThePlatformOnly()
    {
        var dependencies = parsed.Other.Artifact.Dependencies;
        Assert.Equal([Library, TransitiveLibrary, BddToolkit, TechToolkit], SourceDependenciesOf(parsed.Other));
        var annotations = Assert.Single(dependencies, dependency => dependency.Kind == ArtifactKind.Library);
        Assert.Equal(new PackageReference("NoesisVision.Annotations", "0.2.3"), annotations.Package);
    }

    /// <summary>The tech toolkit brings the framework `Microsoft.AspNetCore.App` along: its assemblies are platform too.</summary>
    [Fact]
    public void AFrameworkThatAReferencedProjectBringsIsPlatform()
    {
        var aspNetCore = parsed.Other.Artifact.Dependencies
            .Where(dependency => dependency.Id.Value.StartsWith("A:Microsoft.AspNetCore.", StringComparison.Ordinal)).ToList();
        Assert.NotEmpty(aspNetCore);
        Assert.All(aspNetCore, dependency => Assert.Equal(ArtifactKind.Platform, dependency.Kind));
    }

    /// <summary>MSBuild flattens a project reference into its dependents, unless it is private: a reader that wants every project a unit reaches walks the dependencies transitively.</summary>
    [Fact]
    public void SourceDependenciesAreTheProjectReferencesMSBuildResolved()
    {
        // The toolkits are projects the fixture references by path, and the parse skips them: still
        // references of a compilation, under the id of an assembly the parse did not read.
        Assert.Equal([Library, Other, BddToolkit, TechToolkit], SourceDependenciesOf(parsed.Main));
        Assert.DoesNotContain(parsed.Main.Artifact.Dependencies, dependency => dependency.Id.Value == TransitiveLibrary);
        Assert.Empty(SourceDependenciesOf(parsed.TransitiveLibrary));
        Assert.Empty(SourceDependenciesOf(parsed.LibraryWithoutBlocks));
        Assert.Empty(SourceDependenciesOf(parsed.UnitWithoutModules));
        Assert.Empty(SourceDependenciesOf(parsed.UnreferencedExecutable));
        foreach (var model in parsed.Result.Models)
            Assert.DoesNotContain(model.Artifact.Dependencies, dependency => dependency.Id.Value == UnreferencedExecutable);
    }

    [Fact]
    public void AnExecutableWithoutAssemblyAnnotationsAndAUnitThatIsALibraryProjectAreToldApartByTheirFacts()
    {
        Assert.True(parsed.UnreferencedExecutable.Artifact.Executable);
        Assert.DoesNotContain(parsed.UnreferencedExecutable.Artifact.Annotations, annotation => annotation.Type.Canonical.StartsWith("NoesisVision.", StringComparison.Ordinal));
        Assert.False(parsed.UnitWithoutModules.Artifact.Executable);
        var unit = Assert.Single(parsed.UnitWithoutModules.Artifact.Annotations, annotation => annotation.Type.Canonical == "NoesisVision.Annotations.Infrastructure.DeployableUnitAttribute");
        Assert.Equal("\"Unit without modules\"", Assert.IsType<LiteralAnnotationValue>(Assert.Single(unit.Arguments).Value).Text);
        var library = Assert.Single(parsed.TransitiveLibrary.Artifact.Annotations, annotation => annotation.Type.Canonical == "NoesisVision.Annotations.Logical.LibraryAttribute");
        Assert.Equal("\"Named library\"", Assert.IsType<LiteralAnnotationValue>(Assert.Single(library.Arguments).Value).Text);
        Assert.Equal("code-parsers/dotnet/test/fixtures/CSharpSyntax.TransitiveLibrary", parsed.TransitiveLibrary.Artifact.RootDirectory);
    }

    private static string[] SourceDependenciesOf(CodeModelFile model) =>
        model.Artifact.Dependencies.Where(dependency => dependency.Kind == ArtifactKind.Source).Select(dependency => dependency.Id.Value).ToArray();

    [Fact]
    public void AssemblyLevelNoesisAnnotationsStayOnTheArtifact()
    {
        const string Logical = "NoesisVision.Annotations.Logical.";
        var layer = Assert.Single(parsed.Other.Artifact.Annotations, annotation => annotation.Type.Canonical == Logical + "LayerAttribute");
        Assert.Equal("\"Assembly\"", Assert.IsType<LiteralAnnotationValue>(Assert.Single(layer.Arguments).Value).Text);
        var library = Assert.Single(parsed.Other.Artifact.Annotations, annotation => annotation.Type.Canonical == Logical + "LibraryAttribute");
        Assert.Equal("null", Assert.IsType<LiteralAnnotationValue>(Assert.Single(library.Arguments).Value).Text);
        var namedLibrary = Assert.Single(parsed.LibraryWithoutBlocks.Artifact.Annotations, annotation => annotation.Type.Canonical == Logical + "LibraryAttribute");
        Assert.Equal("\"Named library without blocks\"", Assert.IsType<LiteralAnnotationValue>(Assert.Single(namedLibrary.Arguments).Value).Text);
        var unit = Assert.Single(parsed.Main.Artifact.Annotations, annotation => annotation.Type.Canonical == "NoesisVision.Annotations.Infrastructure.DeployableUnitAttribute");
        Assert.Equal("\"Fixture unit\"", Assert.IsType<LiteralAnnotationValue>(Assert.Single(unit.Arguments).Value).Text);
        Assert.DoesNotContain(parsed.Main.Artifact.Annotations, annotation => annotation.Type.Canonical == Logical + "LayerAttribute");
        Assert.True(parsed.Main.Artifact.Executable);
        Assert.False(parsed.Other.Artifact.Executable);
    }
}
