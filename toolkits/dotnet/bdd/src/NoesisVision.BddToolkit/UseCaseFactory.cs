using System.Reflection;

namespace BddToolkit;

public static partial class Bdd
{
    /// <summary>
    /// A behavior of an application service: the static method of the service that returns its
    /// use case, as a method group. Assign it to a field typed by the use case's input and
    /// output: <c>Behavior&lt;PlaceOrder, OrderPlaced&gt; PlaceWholesaleOrder =
    /// Bdd.Behavior(WholesaleOrderingService.PlaceWholesaleOrder)</c>.
    /// </summary>
    public static UseCaseFactory Behavior(Delegate factory) => new(factory.Method);
}

/// <summary>
/// The static method that returns the use case of a behavior, before it is checked. It becomes a
/// <see cref="Behavior{TInput, TOutput}"/> only through the conversion of the field it is
/// assigned to, which checks that it is a proper use case behavior.
/// </summary>
public readonly struct UseCaseFactory
{
    private const string ApplicationService = "NoesisVision.Annotations.Logical.ApplicationServiceAttribute";
    private const string BehaviorAnnotation = "NoesisVision.Annotations.Logical.BehaviorAttribute";

    private readonly MethodInfo _method;

    internal UseCaseFactory(MethodInfo method) => _method = method;

    internal MethodInfo Method => _method ?? throw new InvalidOperationException("A use case factory needs a method.");

    /// <summary>The name of the behavior: the text of its [Behavior] annotation, else the name of the method.</summary>
    internal string NameFor(Type useCase)
    {
        var method = Method;
        var where = $"{method.DeclaringType?.Name}.{method.Name}";
        if (!method.IsStatic || !method.IsPublic)
            throw new BehaviorNotAUseCase($"{where} is not a public static method of an application service.");
        if (method.DeclaringType?.GetCustomAttributesData().Any(Is(ApplicationService)) != true)
            throw new BehaviorNotAUseCase($"{where}: {method.DeclaringType?.Name} is not marked [ApplicationService].");
        if (method.ReturnType != useCase)
            throw new BehaviorNotAUseCase($"{where} returns {Display(method.ReturnType)}, not {Display(useCase)}.");

        var annotated = method.GetCustomAttributesData().FirstOrDefault(Is(BehaviorAnnotation))?
            .ConstructorArguments.FirstOrDefault().Value as string;
        return string.IsNullOrWhiteSpace(annotated) ? method.Name : annotated;
    }

    private static Func<CustomAttributeData, bool> Is(string fullName) =>
        attribute => attribute.AttributeType.FullName == fullName;

    private static string Display(Type type) => type.IsGenericType
        ? $"{type.Name[..type.Name.IndexOf('`')]}<{string.Join(", ", type.GenericTypeArguments.Select(Display))}>"
        : type.Name;
}

/// <summary>A behavior declared with <see cref="Bdd.Behavior(Delegate)"/> that is not a use case of an application service.</summary>
public sealed class BehaviorNotAUseCase(string message) : Exception(message);
