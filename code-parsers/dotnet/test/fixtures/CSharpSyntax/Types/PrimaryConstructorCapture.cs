namespace CSharpSyntax.Types;

public class PrimaryConstructorCaptureBase(int initializesBaseFieldOnly)
{
    protected readonly int BaseField = initializesBaseFieldOnly;
}

// A parameter is captured when an instance member body reads it; initializers and the base call capture nothing.
public class PrimaryConstructorCapture(
    int capturedByMethod,
    int capturedByExpressionBodiedProperty,
    int capturedByAccessor,
    int capturedByIndexer,
    int capturedByLambdaInMethod,
    int capturedByAssignment,
    int capturedAndInitializesField,
    int initializesFieldOnly,
    int initializesPropertyOnly,
    int passedToBaseOnly,
    int usedByLambdaInInitializerOnly,
    int namedByNameofOnly,
    int neverUsed) : PrimaryConstructorCaptureBase(passedToBaseOnly)
{
    private readonly int _initialized = initializesFieldOnly;
    private readonly int _alsoInitialized = capturedAndInitializesField;
    private readonly Func<int> _lambdaInInitializer = () => usedByLambdaInInitializerOnly;

    public int InitializedProperty { get; } = initializesPropertyOnly;

    public int ExpressionBodiedProperty => capturedByExpressionBodiedProperty;

    public int PropertyWithAccessor
    {
        get { return capturedByAccessor; }
    }

    public int this[int index] => capturedByIndexer + index;

    public int Method() => capturedByMethod + capturedAndInitializesField;

    public Func<int> LambdaInMethod() => () => capturedByLambdaInMethod;

    public void Assign(int value) => capturedByAssignment = value;

    public string NameOf() => nameof(namedByNameofOnly);
}

public partial class PartialPrimaryConstructorCapture(int capturedInOtherPart, int unusedInAnyPart);

public partial class PartialPrimaryConstructorCapture
{
    public int Method() => capturedInOtherPart;
}

public struct StructPrimaryConstructorCapture(int captured, int initializesFieldOnly)
{
    public int Field = initializesFieldOnly;

    public readonly int Method() => captured;
}

// A positional parameter is a property: the body reads the property, so nothing is captured.
public record RecordPrimaryConstructorCapture(int Positional)
{
    public int Method() => Positional;
}

// The explicit member hides the parameter of the same name in member bodies.
public class PrimaryConstructorParameterHiddenByMember(int hidden)
{
    private readonly int hidden = hidden;

    public int Method() => hidden;
}

public class PrimaryConstructorCaptureInOtherBodies(
    int capturedByLocalFunction,
    int capturedByEventAccessor,
    int capturedByFinalizer,
    int namedArgumentOnly,
    int shadowedByLocal,
    int shadowedByMethodParameter,
    int shadowedByLambdaParameter)
{
    public event Action EventWithAccessors
    {
        add { _ = capturedByEventAccessor; }
        remove { }
    }

    ~PrimaryConstructorCaptureInOtherBodies() => _ = capturedByFinalizer;

    public int LocalFunctionInMethod()
    {
        return Local();

        int Local() => capturedByLocalFunction;
    }

    // The name of a named argument is the parameter's name, not a use of its value.
    public PrimaryConstructorCaptureInOtherBodies NamedArgument() =>
        new(0, 0, 0, namedArgumentOnly: 1, 0, 0, 0);

    public int ShadowingLocal()
    {
        var shadowedByLocal = 1;
        return shadowedByLocal;
    }

    public int ShadowingMethodParameter(int shadowedByMethodParameter) => shadowedByMethodParameter;

    public Func<int, int> ShadowingLambdaParameter() => shadowedByLambdaParameter => shadowedByLambdaParameter;
}

public class GenericPrimaryConstructorCapture<T>(T captured, T initializesFieldOnly)
{
    private readonly T _field = initializesFieldOnly;

    public T Method() => captured;
}

public record struct RecordStructPrimaryConstructorCapture(int Positional)
{
    public readonly int Method() => Positional;
}
