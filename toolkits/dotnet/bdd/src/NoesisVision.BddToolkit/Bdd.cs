using System.Reflection;
using System.Runtime.CompilerServices;

namespace BddToolkit;

/// <summary>
/// Entry point. A behavior, a rule, a process and an actor are static fields: the field
/// name is the name, and the field is what a scenario refers to.
/// </summary>
public static partial class Bdd
{
    public static RuleBuilder Rule([CallerMemberName] string name = "") => new(name);

    public static ManualProcess ManualProcess([CallerMemberName] string name = "") => new(name);

    public static Actor Actor([CallerMemberName] string name = "") => new(name);

    public static ScenarioStart Scenario([CallerMemberName] string name = "") => new(name);
}

/// <summary>The output of a behavior that returns nothing, and the input of one that takes nothing.</summary>
public readonly record struct Nothing;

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
public abstract class Behavior<TInput, TOutput>
{
    private protected Behavior(string name, MethodInfo method, Type subject)
    {
        Name = name;
        Method = method;
        Subject = subject;
    }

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
        new Behavior<NoesisVision.Patterns.UseCase<TInput, TOutput>, TInput, TOutput>(
            factory.NameFor(typeof(NoesisVision.Patterns.UseCase<TInput, TOutput>)), factory.Method,
            (useCase, input) => useCase(input));
}

/// <summary>A behavior that runs on an instance of <typeparamref name="TSubject"/>.</summary>
public sealed class Behavior<TSubject, TInput, TOutput>(
    string name, MethodInfo method, Func<TSubject, TInput, Task<TOutput>> invoke)
    : Behavior<TInput, TOutput>(name, method, typeof(TSubject))
{
    public Task<TOutput> InvokeOn(TSubject subject, TInput input) => invoke(subject, input);

    public override Task<TOutput> InvokeOn(object subject, TInput input) => invoke((TSubject)subject, input);
}

/// <summary>A business rule and the behavior it is about.</summary>
public sealed record Rule<TInput, TOutput>(string Name, Behavior<TInput, TOutput> Behavior);

public readonly struct RuleBuilder(string name)
{
    public Rule<TInput, TOutput> For<TInput, TOutput>(Behavior<TInput, TOutput> behavior) => new(name, behavior);
}

/// <summary>A sequence of behaviors that people run, one after another. Any behavior can take part.</summary>
public sealed record ManualProcess(string Name);

/// <summary>A behavior of a building block whose lambda is not one call of a method on its first parameter.</summary>
public sealed class BehaviorNotOneCall(string message) : Exception(message);

/// <summary>Someone who runs behaviors of the system.</summary>
public sealed record Actor(string Name);
