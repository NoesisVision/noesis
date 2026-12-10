using NoesisVision.Annotations.Logical;

// Types the projection turns into building blocks, one per annotation, plus the
// member forms that become (or do not become) properties.
namespace CSharpSyntax.Projection.Blocks;

/// <summary>Doc comment shadowed by the Definition.</summary>
[Aggregate]
[Definition("An aggregate with a *short* description.")]
public class AggregateBlock
{
    private readonly List<EntityBlock> _entities = new();
    public const int ConstantIsNoProperty = 1;
    public static int StaticIsProperty;
    public event Action? EventIsNoProperty;

    /// <summary>A collection, backed by a field of the same name.</summary>
    public IReadOnlyList<EntityBlock> Entities => _entities;

    public ValueObjectBlock? OptionalValueObject { get; private set; }

    public DateTime? OptionalPrimitive { get; private set; }

    public EnumBlock Enum { get; private set; } = EnumBlock.First;

    public Dictionary<string, int> DictionaryHasNoWord { get; } = new();

    public UnannotatedInterface? UnannotatedTypeHasNoWord { get; set; }

    public int this[int index] => index;

    internal int InternalIsProperty { get; set; }

    [Repository]
    public interface Repository
    {
        Task<AggregateBlock> GetBy(ValueObjectBlock id);

        Task Save(AggregateBlock aggregate);
    }

    [Event]
    public record NestedEvent(ValueObjectBlock Id);

    [Entity("Named nested entity")]
    public class NestedEntityNamedByAnnotation;
}

[Entity]
public class EntityBlock
{
    public ValueObjectBlock Value { get; } = new(Guid.Empty);
}

/// <summary>Deriving from a block gives no block without an annotation of its own.</summary>
public class DerivedFromBlockWithoutAnnotation : EntityBlock;

[ValueObject]
public record ValueObjectBlock(Guid Value);

[ValueObject]
public readonly record struct RecordStructBlock(int Value);

[ValueObject]
public struct StructBlock
{
    public int Value;
}

/// <summary>The name override is no element name, so the code's name stands.</summary>
[ValueObject("Blocks.Badly named")]
public record NameOverrideIsNoElementName(int Value);

/// <summary>An enum is a block without properties.</summary>
[ValueObject]
public enum EnumBlock
{
    First,
    Second,
}

[Command]
public record CommandBlock(ValueObjectBlock Id, string? Note);

[Query]
public record QueryBlock(int Page);

[Event]
public record EventBlock(ValueObjectBlock Id);

[Dto]
public class DtoBlock
{
    public ValueObjectBlock Id { get; set; } = new(Guid.Empty);

    public string? Note { get; set; }
}

[Dto]
public readonly record struct DtoRecordStructBlock(int Value);

/// <summary>A dto is data like a value object: a message holds it as state.</summary>
[Command]
public record CommandWithDtoState(DtoBlock Dto, IReadOnlyList<DtoRecordStructBlock> ManyDtos, DtoInterfaceBlock? OptionalDto);

[IsNotSourceOfTruth]
public record ReadModelBlock(ValueObjectBlock Id, string Name);

[DomainService]
public class DomainServiceBlock;

[ApplicationService]
public class ApplicationServiceBlock;

[Factory]
public class FactoryBlock;

[Gateway]
public interface ExternalIntegrationBlock
{
    decimal RateFor(string currency);
}

/// <summary>A generic block; its type parameter resolves through the constraint.</summary>
[Repository]
public interface GenericRepositoryBlock<T> where T : AggregateBlock
{
    T Get(ValueObjectBlock id);
}

[Entity]
public abstract class AbstractBlock;

[Entity]
public class ImplementsBlocksAndOthers : AbstractBlock, ExternalIntegrationBlock, UnannotatedInterface
{
    public decimal RateFor(string currency) => 0m;
}

/// <summary>Not annotated: no block, so members typed with it have no word.</summary>
public interface UnannotatedInterface;

/// <summary>An interface can be a value object, an event and a dto.</summary>
[ValueObject]
public interface ValueObjectInterfaceBlock
{
    int Value { get; }
}

[Event]
public interface EventInterfaceBlock
{
    ValueObjectBlock Id { get; }
}

[Dto]
public interface DtoInterfaceBlock
{
    int Value { get; }
}
