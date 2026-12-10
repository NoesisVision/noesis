using CSharpSyntax.OtherProject.Projection;
using NoesisVision.Annotations.Logical;

// C# 15 unions as building blocks: top-level and nested, as state, as input, with a
// behavior of their own, and a call through a union value.
namespace CSharpSyntax.Projection.Unions;

[ValueObject]
public record FirstCase(int Value);

[ValueObject]
public record SecondCase(string Text);

[ValueObject]
public readonly union TopLevelUnion(FirstCase, SecondCase)
{
    public bool IsFirst() => this is FirstCase;
}

[Aggregate]
public class UnionHolder
{
    [ValueObject]
    public readonly union NestedUnion(NestedCaseA, NestedCaseB)
    {
        public int Weight() => this switch
        {
            NestedCaseA => 0,
            NestedCaseB withValue => withValue.Value,
        };
    }

    [ValueObject]
    public record NestedCaseA;

    [ValueObject]
    public record NestedCaseB(int Value);

    public NestedUnion UnionAsState { get; private set; } = new NestedCaseA();

    public TopLevelUnion? OptionalUnionAsState { get; private set; }

    public UnionFromOtherProject UnionFromOtherProjectAsState { get; private set; } = "text";

    public void UnionAsInput(TopLevelUnion input, NestedUnion nested) => UnionAsState = nested;

    public NestedUnion UnionAsOutput() => UnionAsState;
}

[DomainService]
public class CallsThroughUnion
{
    public bool ViaParameter(TopLevelUnion value) => value.IsFirst();

    public int ViaState(UnionHolder holder) => holder.UnionAsState.Weight();

    public bool ViaUnionFromOtherProject(UnionHolder holder) => holder.UnionFromOtherProjectAsState.IsText();
}
