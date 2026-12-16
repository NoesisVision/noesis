using NoesisVision.Annotations.Logical;
using System.Reflection;
using NoesisVision.TechToolkit.Application;

namespace NoesisVision.BddToolkit;

/// <summary>
/// One behavior: a use case of an application service, or a method of a building block. It is
/// not bound to an instance, so many rules and many processes can share it. Rules, scenarios
/// and drivers know only its input and output; the type it runs on is a value,
/// <see cref="Subject"/>, which a driver uses to find the instance.
/// <para>
/// A behavior is the method that implements it, <see cref="Method"/>: two declarations of one
/// method are equal, and two overloads of a method are two behaviors.
/// </para>
/// </summary>
[ValueObject]
public abstract class Behavior<TInput, TOutput>
{
    private protected Behavior(string name, MethodInfo method, Type subject)
    {
        Name = name;
        Method = method;
        Subject = subject;
    }

    /// <summary>
    /// For messages only: the text of the [Behavior] annotation of a use case, else the name of its
    /// method; the field's name for a behavior of a building block.
    /// </summary>
    public string Name { get; }

    /// <summary>
    /// The method that implements the behavior: the static method of an application service that
    /// returns its use case, or the method of a building block that the lambda calls.
    /// </summary>
    public MethodInfo Method { get; }

    /// <summary>The type the behavior runs on: a building block, or the use case of an application service.</summary>
    public Type Subject { get; }

    public abstract Task<TOutput> InvokeOn(object subject, TInput input);

    public sealed override bool Equals(object? other) => other is Behavior<TInput, TOutput> behavior && behavior.Method == Method;

    public sealed override int GetHashCode() => Method.GetHashCode();

    public override string ToString() => $"{Name} ({Method.DeclaringType?.Name}.{Method.Name})";

    /// <summary>
    /// A use case: <c>Behavior&lt;PlaceOrder, OrderPlaced&gt; PlaceWholesaleOrder =
    /// Bdd.Behavior(WholesaleOrderingService.PlaceWholesaleOrder)</c>. The factory must return
    /// exactly this behavior's use case.
    /// </summary>
    public static implicit operator Behavior<TInput, TOutput>(UseCaseFactory factory) =>
        new Behavior<UseCase<TInput, TOutput>, TInput, TOutput>(
            factory.NameFor(typeof(UseCase<TInput, TOutput>)), factory.Method,
            (useCase, input) => useCase(input));
}
