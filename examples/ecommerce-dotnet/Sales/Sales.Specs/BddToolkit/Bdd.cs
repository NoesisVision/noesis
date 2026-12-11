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
/// One behavior of one building block: a method of an aggregate, a domain service, a handler.
/// It is not bound to an instance, so many rules and many processes can share it.
/// </summary>
public sealed class Behavior<TSubject, TInput, TOutput>(string name, Func<TSubject, TInput, Task<TOutput>> invoke)
{
    public string Name { get; } = name;

    public Task<TOutput> InvokeOn(TSubject subject, TInput input) => invoke(subject, input);
}

/// <summary>A business rule and the behavior it is about.</summary>
public sealed record Rule<TSubject, TInput, TOutput>(string Name, Behavior<TSubject, TInput, TOutput> Behavior);

public readonly struct RuleBuilder(string name)
{
    public Rule<TSubject, TInput, TOutput> For<TSubject, TInput, TOutput>(
        Behavior<TSubject, TInput, TOutput> behavior) => new(name, behavior);
}

/// <summary>A sequence of behaviors that people run, one after another. Any behavior can take part.</summary>
public sealed record ManualProcess(string Name);

/// <summary>Someone who runs behaviors of the system.</summary>
public sealed record Actor(string Name);
