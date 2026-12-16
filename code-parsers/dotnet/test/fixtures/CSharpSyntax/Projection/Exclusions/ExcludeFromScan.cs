using NoesisVision.Annotations;
using NoesisVision.Annotations.Logical;

// [ExcludeFromScan] on a type and on the members that would be a behavior, a state member
// and a held non-data block. An excluded method is no behavior, but calls still pass through it.
namespace CSharpSyntax.Projection.Exclusions
{
    [ExcludeFromScan]
    [DomainService]
    public class ExcludedBlock
    {
        public void BehaviorOfExcludedBlock() => KeptCollaborator.ReachedThroughExcludedBlock();

        [ValueObject]
        public record NestedInExcludedBlock(int Value);
    }

    [ExcludeFromScan]
    [ValueObject]
    public record ExcludedDataBlock(int Value);

    // Exclusion is not inherited, and the excluded base is no block to extend.
    [DomainService]
    public class DerivedFromExcludedBlockIsKept : ExcludedBlock;

    [DomainService]
    public class KeptCollaborator
    {
        public void Work() { }

        public static void ReachedThroughExcludedBlock() { }
    }

    [Entity]
    public class BlockWithExcludedMembers
    {
        [ExcludeFromScan]
        private readonly KeptCollaborator _excludedCollaborator = new();

        private readonly KeptCollaborator _keptCollaborator = new();

        private readonly ExcludedBlock? _collaboratorTypedByExcludedBlock;

        [ExcludeFromScan]
        public int ExcludedState { get; set; }

        [ExcludeFromScan]
        public int ExcludedStateField;

        public int KeptState { get; set; }

        public ExcludedDataBlock? StateTypedByExcludedBlock { get; set; }

        [ExcludeFromScan]
        public void ExcludedBehavior() => _excludedCollaborator.Work();

        public void KeptBehavior() => _keptCollaborator.Work();

        public void CallsExcludedBehaviors(ExcludedBlock excluded)
        {
            ExcludedBehavior();
            excluded.BehaviorOfExcludedBlock();
        }
    }

    [DomainService]
    public class BlockWithExcludedCapturedParameter(
        [ExcludeFromScan] KeptCollaborator excludedCapturedParameter,
        KeptCollaborator keptCapturedParameter)
    {
        public void UsesBothParameters()
        {
            excludedCapturedParameter.Work();
            keptCapturedParameter.Work();
        }
    }

    // An annotation on a positional parameter stays on the parameter: the property it declares is no state.
    [ValueObject]
    public record RecordWithExcludedPositionalParameter([ExcludeFromScan] int ExcludedPositional, int KeptPositional);

    [DomainService]
    public class BlockWithExcludedSignatureParts
    {
        // The inputs that stay keep their positions, 1 and 3.
        public void BehaviorWithExcludedParameter(int kept, [ExcludeFromScan] int excluded, int keptAfter) { }

        // No output, and the input stays.
        [return: ExcludeFromScan]
        public int BehaviorWithExcludedReturn(int kept) => kept;
    }

    // An excluded delegate declares nothing: neither its block mark nor its behavior mark is reported.
    [ExcludeFromScan]
    [InAdapter]
    [Behavior("Never a behavior")]
    public delegate void ExcludedDelegateBlock(int input);

    [InAdapter]
    [return: ExcludeFromScan]
    public delegate int DelegateBlockWithExcludedReturn(int input);
}

// The name only starts like the excluded namespace's: nothing here is excluded.
namespace CSharpSyntax.Projection.Exclusions.ExcludedByNamespaceButSibling
{
    [DomainService]
    public class BlockInSiblingWithSamePrefixIsKept;
}

// ApplyOnNamespace on a nested type is ignored whole, with a warning: it excludes
// neither the namespace nor the nested type.
namespace CSharpSyntax.Projection.Exclusions.NamespaceExclusionOnNestedType
{
    [DomainService]
    public class OuterOfNestedNamespaceExcluder
    {
        [ExcludeFromScan(ApplyOnNamespace = true)]
        [ValueObject]
        public record NestedExcludesNamespaceIsKept(int Value);
    }

    [DomainService]
    public class BlockBesideNestedNamespaceExcluderIsKept;
}
