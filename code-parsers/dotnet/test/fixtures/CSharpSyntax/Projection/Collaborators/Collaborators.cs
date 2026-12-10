using CSharpSyntax.Projection.Delegates;
using NoesisVision.Annotations.Logical;

// What a block holds through a field, a property or a captured primary-constructor parameter of any
// visibility is a collaborator when it is a non-data block, state when a data block or a primitive.
namespace CSharpSyntax.Projection.Collaborators;

[Repository]
public interface CollaboratorRepository
{
    void Save();
}

[DomainService]
public class CollaboratorService
{
    public void Work() { }
}

[Gateway]
public interface CollaboratorGateway;

[ValueObject]
public record CollaboratorData(int Value);

public class NotABlock;

[ApplicationService]
public class NonDataHolder(
    CollaboratorRepository capturedParameter,
    IReadOnlyList<CollaboratorService> capturedManyParameter,
    CollaboratorService capturedParameterAlsoInitializingField,
    CollaboratorService parameterInitializingFieldOnly,
    CollaboratorGateway parameterInitializingPropertyOnly,
    CollaboratorService parameterNeverUsed,
    CollaboratorData capturedDataParameterIsState,
    int capturedPrimitiveParameterIsState)
{
    private static readonly CollaboratorService StaticField = new();

    private readonly CollaboratorService _privateField = parameterInitializingFieldOnly;
    // The compiler keeps both the field and the captured parameter: two collaborators.
    private readonly CollaboratorService _fieldInitializedByCapturedParameter = capturedParameterAlsoInitializingField;
    private readonly CollaboratorRepository _explicitBackingField = null!;
    private readonly IReadOnlyList<CollaboratorService> _manyInPrivateField = [];
    private readonly CollaboratorGateway? _optionalInPrivateField;
    private readonly DelegateBlock? _delegateBlockInPrivateField;
    private readonly NotABlock? _privateNonBlockFieldIsNeither;
    private readonly CollaboratorData _privateDataFieldIsState = capturedDataParameterIsState;
    private readonly int _privatePrimitiveFieldIsState;

    public CollaboratorGateway PublicProperty { get; } = parameterInitializingPropertyOnly;

    private CollaboratorService? PrivateProperty { get; set; }

    // Property and backing field are one collaborator, through the property.
    public CollaboratorRepository PropertyWithExplicitBackingField => _explicitBackingField;

    // Reads a field without exposing it: the field stays the collaborator.
    public int CountReadsFieldButIsNoBackingProperty => _manyInPrivateField.Count;

    public CollaboratorService PropertyWithFieldKeyword
    {
        get => field;
        set => field = value;
    } = StaticField;

    public void UsesCapturedParameters()
    {
        capturedParameter.Save();
        capturedParameterAlsoInitializingField.Work();
        _ = capturedManyParameter.Count + capturedDataParameterIsState.Value + capturedPrimitiveParameterIsState;
    }
}

[Aggregate]
public class DataHolder(CollaboratorService capturedParameter, CollaboratorGateway parameterNeverUsed)
{
    private readonly CollaboratorRepository? _privateField;

    public CollaboratorGateway? PublicPropertyIsCollaboratorNotState { get; set; }

    public static CollaboratorGateway? StaticPropertyIsCollaboratorNotState { get; set; }

    public CollaboratorData PublicDataPropertyIsState { get; } = new(0);

    public void UsesCapturedParameter() => capturedParameter.Work();
}

// A positional parameter is a property, never captured.
[Command]
public record RecordHolder(CollaboratorService PositionalCollaborator, CollaboratorData PositionalState);

// Members count for the type that declares them: the derived holder has none of the base's.
[DomainService]
public class BaseHolder(CollaboratorRepository capturedByBase)
{
    protected readonly CollaboratorService HeldByBase = new();

    public void UsesCapturedParameter() => capturedByBase.Save();
}

[DomainService]
public class DerivedHolderHasNoneOfTheBaseCollaborators(CollaboratorRepository parameterPassedToBaseOnly) : BaseHolder(parameterPassedToBaseOnly)
{
    private readonly CollaboratorGateway? _ownCollaborator;

    public void UsesBaseField() => HeldByBase.Work();
}

// The property of an interface, and an abstract one, is held like any other.
[Gateway]
public interface InterfaceHolder
{
    CollaboratorService InterfacePropertyIsCollaborator { get; }
}

[DomainService]
public abstract class AbstractHolder
{
    protected abstract CollaboratorRepository AbstractPropertyIsCollaborator { get; }
}

public interface ForeignGeneric<T>;

// A collaborator is looked for through the collections and wrappers of the platform only,
// Lazy<T> and Func<T> among them: a generic type of the code that names a block holds none.
[DomainService]
public class WrapperHolder
{
    // Static counts like instance, and a block may hold itself.
    public static readonly WrapperHolder SelfReferenceIsCollaborator = new();

    private readonly Lazy<CollaboratorService> _lazy = new(() => new CollaboratorService());
    private readonly Func<CollaboratorRepository>? _factory;
    private readonly ForeignGeneric<CollaboratorService>? _foreignGenericIsNoCollaborator;
    private readonly ForeignGeneric<WrapperHolder>? _foreignGenericOfItselfIsNoCollaborator;
    private readonly Dictionary<string, CollaboratorService> _dictionaryIsNoCollaborator = [];
}

// A property and the field or the captured parameter of its type that it is named after are one
// collaborator, named after the property, static or not; under another type they are two.
[DomainService]
public class ExposingHolder(CollaboratorRepository repository, CollaboratorService service)
{
    private static readonly CollaboratorGateway? _gateway;

    public CollaboratorRepository Repository => repository;

    public CollaboratorGateway? Gateway => _gateway;

    public CollaboratorGateway? Service => _gateway;

    public void UsesCapturedParameter() => service.Work();
}
