using NoesisVision.Annotations.Logical;

// A block and a step in the other artifact: a chain from CSharpSyntax crosses into it.
namespace CSharpSyntax.OtherProject.Projection;

[DomainService]
public class BlockFromOtherProject
{
    public void Target() { }
}

public static class StepFromOtherProject
{
    public static void Forward() => new BlockFromOtherProject().Target();
}

[ValueObject]
public record UnionCaseFromOtherProject(int Value);

/// <summary>A union a block of CSharpSyntax holds as state.</summary>
[ValueObject]
public readonly union UnionFromOtherProject(UnionCaseFromOtherProject, string)
{
    public bool IsText() => this is string;
}
