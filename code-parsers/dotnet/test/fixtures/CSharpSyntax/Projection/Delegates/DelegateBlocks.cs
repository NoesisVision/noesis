using NoesisVision.Annotations;
using NoesisVision.Annotations.Logical;

// A delegate is never a building block and has no behavior, whatever annotation it carries: each of these is dropped.
namespace CSharpSyntax.Projection.Delegates;

[ValueObject]
public record DelegateInput(int Value);

[ValueObject]
public record DelegateOutput(int Value);

[InAdapter]
public delegate DelegateOutput DelegateBlock(DelegateInput input, int count);

[InAdapter("Custom name")]
public delegate void DelegateBlockNamedByAnnotation(DelegateInput input);

[InAdapter]
[Behavior("Named delegate behavior")]
public delegate Task<DelegateOutput> DelegateBlockWithNamedBehavior(DelegateInput? optionalInput);

public delegate void DelegateWithoutAnnotation(DelegateInput input);

// Generic or not, a delegate is no block.
[InAdapter]
public delegate TResult GenericDelegateBlock<TInput, TResult>(TInput input)
    where TInput : DelegateInput
    where TResult : DelegateOutput;

/// <summary>A delegate with a block annotation and a documentation comment.</summary>
[InAdapter]
public delegate void DocumentedDelegateBlock(DelegateInput input);

// No behavior, so the excluded parameter is an input of nothing.
[InAdapter]
public delegate void DelegateBlockWithExcludedParameter(DelegateInput input, [ExcludeFromScan] int excluded);

// [Behavior] on a delegate makes nothing, and is reported.
[Behavior("Never a behavior")]
public delegate void MarkedDelegateWithoutBlock(DelegateInput input);

[DomainService]
public class DelegateBlockCaller
{
    // Nested in a block: no block either.
    [InAdapter]
    public delegate void NestedDelegateBlock(DelegateInput input);

    // A parameter typed by a delegate has no word in the model: no input.
    public DelegateOutput Call(DelegateBlock handler, DelegateInput input) => handler(input, 1);
}
