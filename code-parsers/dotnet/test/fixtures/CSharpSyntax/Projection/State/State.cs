using CSharpSyntax.Projection.Blocks;
using NoesisVision.Annotations.Logical;

// A block of any kind has state: what it holds that is typed by a primitive or a data block,
// whatever the visibility; [IsNotSourceOfTruth] marks a whole type's state or one member's.
namespace CSharpSyntax.Projection.State;

[IsNotSourceOfTruth]
[ValueObject]
public record NotSourceOfTruthType(int Copied, ValueObjectBlock AlsoCopied);

// [IsNotSourceOfTruth] is not inherited, and the base's members are no state of the derived block.
[ValueObject]
public record DerivedFromNotSourceOfTruthType(int Copied, ValueObjectBlock AlsoCopied, int Own) : NotSourceOfTruthType(Copied, AlsoCopied);

[IsNotSourceOfTruth]
[ValueObject]
public struct NotSourceOfTruthStruct
{
    public int Copied;
}

[Entity]
public class NotSourceOfTruthMembers
{
    [IsNotSourceOfTruth]
    public int CopiedProperty { get; set; }

    [IsNotSourceOfTruth]
    public int CopiedField;

    [field: IsNotSourceOfTruth]
    public int PropertyWithMarkedBackingField { get; set; }

    public int OwnProperty { get; set; }

    public int OwnField;
}

// A static member is state like an instance one; a constant never is.
[Entity]
public class DataBlockWithStaticMembers
{
    public const int ConstantIsNoState = 1;

    public static int StaticFieldIsState;

    public static ValueObjectBlock? StaticPropertyIsState { get; set; }

    public static readonly ValueObjectBlock WellKnownInstanceIsState = new(Guid.Empty);
}

[ValueObject]
public record NotSourceOfTruthPositional([property: IsNotSourceOfTruth] int Copied, int Own);

[DomainService]
public class NonDataBlockWithPublicMembers
{
    public int PrimitivePropertyIsState { get; set; }

    public int PrimitiveFieldIsState;

    public ValueObjectBlock? DataBlockPropertyIsState { get; set; }
}

[Provider]
public interface ProviderWithPublicProperty
{
    DateTime PrimitivePropertyIsState { get; }
}

[Entity]
public class DataBlockHoldingNonDataBlock
{
    public NonDataBlockWithPublicMembers NonDataBlockIsCollaboratorNotState { get; } = new();

    public ProviderWithPublicProperty? OptionalNonDataBlockIsCollaboratorNotState { get; set; }

    public IReadOnlyList<NonDataBlockWithPublicMembers> ManyNonDataBlocksAreCollaboratorsNotState { get; } = [];

    public ValueObjectBlock DataBlockIsState { get; } = new(Guid.Empty);
}

// State is read off members of any visibility; a backing field is one with the property of
// its name that holds its type, whatever collection of the platform each holds it in.
[Entity]
public class DataBlockWithPrivateState
{
    private readonly int _privateFieldIsState;

    private ValueObjectBlock? PrivatePropertyIsState { get; set; }

    protected internal DateTime ProtectedInternalFieldIsState;

    private readonly List<ValueObjectBlock> _backedCollection = [];

    public IReadOnlyList<ValueObjectBlock> BackedCollection => _backedCollection;

    private readonly ForeignGenericOfState<ValueObjectBlock>? _foreignGenericIsNoState;
}

public interface ForeignGenericOfState<T>;

// A block that does work has state too, and its copy mark counts the same.
[IsNotSourceOfTruth]
[Repository]
public class NonDataBlockWithPrivateState(int capturedPrimitiveIsState)
{
    private static readonly ValueObjectBlock _privateStaticFieldIsState = new(Guid.Empty);

    private readonly Dictionary<Guid, ValueObjectBlock> _dictionaryIsNoState = [];

    public int UsesCapturedParameter() => capturedPrimitiveIsState;
}
