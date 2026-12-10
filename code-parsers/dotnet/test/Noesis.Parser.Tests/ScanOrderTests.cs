using Noesis.Parser.CSharp.Loading;

namespace Noesis.Parser.Tests;

public class ScanOrderTests
{
    private static ScannedProject Project(string relativePath, string name, params string[] references) =>
        new("/repo/" + relativePath, name, relativePath, references.Select(reference => "/repo/" + reference).ToArray());

    private static string[] Order(params ScannedProject[] projects) =>
        ScanOrder.Of(projects, projects).Select(project => project.RelativePath).ToArray();

    [Fact]
    public void AProjectComesAfterEveryProjectItDependsOn()
    {
        var order = Order(
            Project("a/App.csproj", "App", "m/Middle.csproj"),
            Project("m/Middle.csproj", "Middle", "z/Leaf.csproj"),
            Project("z/Leaf.csproj", "Leaf"));

        Assert.Equal(["z/Leaf.csproj", "m/Middle.csproj", "a/App.csproj"], order);
    }

    [Fact]
    public void ProjectsWithEquallyManyDependenciesGoByNameWhateverOrderTheyComeIn()
    {
        var b = Project("1/B.csproj", "B");
        var a = Project("2/A.csproj", "A");
        var c = Project("0/C.csproj", "C");

        Assert.Equal(["2/A.csproj", "1/B.csproj", "0/C.csproj"], Order(b, a, c));
        Assert.Equal(Order(b, a, c), Order(c, b, a));
    }

    [Fact]
    public void ProjectsOfOneNameGoByRelativePath()
    {
        var order = Order(Project("y/Same.csproj", "Same"), Project("x/Same.csproj", "Same"));

        Assert.Equal(["x/Same.csproj", "y/Same.csproj"], order);
    }

    [Fact]
    public void ADependencyThroughAProjectThatIsNotSelectedCounts()
    {
        var leaf = Project("z/Leaf.csproj", "Leaf");
        var hidden = Project("h/Hidden.csproj", "Hidden", "z/Leaf.csproj");
        var app = Project("a/App.csproj", "App", "h/Hidden.csproj");

        var order = ScanOrder.Of([app, leaf], [app, hidden, leaf]).Select(project => project.Name);

        Assert.Equal(["Leaf", "App"], order);
    }

    [Fact]
    public void ADependencyReachedTwiceCountsOnce()
    {
        var order = Order(
            Project("d/Diamond.csproj", "Diamond", "l/Left.csproj", "r/Right.csproj"),
            Project("l/Left.csproj", "Left", "b/Base.csproj"),
            Project("r/Right.csproj", "Right", "b/Base.csproj"),
            Project("w/Wide.csproj", "Wide", "l/Left.csproj", "r/Right.csproj", "o/Other.csproj"),
            Project("b/Base.csproj", "Base"),
            Project("o/Other.csproj", "Other"));

        Assert.Equal(["b/Base.csproj", "o/Other.csproj", "l/Left.csproj", "r/Right.csproj", "d/Diamond.csproj", "w/Wide.csproj"], order);
    }
}
