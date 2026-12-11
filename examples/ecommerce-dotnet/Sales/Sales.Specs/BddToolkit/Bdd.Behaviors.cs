using System.Runtime.CompilerServices;

namespace BddToolkit;

// One factory for each shape of a behavior: 0 to 3 inputs, with or without output, sync or async.
// All of them give the same Behavior<TSubject, TInput, TOutput>: several inputs become one tuple.
public static partial class Bdd
{
    public static Behavior<TSubject, Nothing, Nothing> Behavior<TSubject>(
        Action<TSubject> behavior, [CallerMemberName] string name = "") =>
        new(name, (subject, input) => { behavior(subject); return Task.FromResult(default(Nothing)); });

    public static Behavior<TSubject, Nothing, TOutput> Behavior<TSubject, TOutput>(
        Func<TSubject, TOutput> behavior, [CallerMemberName] string name = "") =>
        new(name, (subject, input) => Task.FromResult(behavior(subject)));

    public static Behavior<TSubject, Nothing, Nothing> Behavior<TSubject>(
        Func<TSubject, Task> behavior, [CallerMemberName] string name = "") =>
        new(name, async (subject, input) => { await behavior(subject); return default; });

    public static Behavior<TSubject, Nothing, TOutput> Behavior<TSubject, TOutput>(
        Func<TSubject, Task<TOutput>> behavior, [CallerMemberName] string name = "") =>
        new(name, (subject, input) => behavior(subject));

    public static Behavior<TSubject, T1, Nothing> Behavior<TSubject, T1>(
        Action<TSubject, T1> behavior, [CallerMemberName] string name = "") =>
        new(name, (subject, input) => { behavior(subject, input); return Task.FromResult(default(Nothing)); });

    public static Behavior<TSubject, T1, TOutput> Behavior<TSubject, T1, TOutput>(
        Func<TSubject, T1, TOutput> behavior, [CallerMemberName] string name = "") =>
        new(name, (subject, input) => Task.FromResult(behavior(subject, input)));

    public static Behavior<TSubject, T1, Nothing> Behavior<TSubject, T1>(
        Func<TSubject, T1, Task> behavior, [CallerMemberName] string name = "") =>
        new(name, async (subject, input) => { await behavior(subject, input); return default; });

    public static Behavior<TSubject, T1, TOutput> Behavior<TSubject, T1, TOutput>(
        Func<TSubject, T1, Task<TOutput>> behavior, [CallerMemberName] string name = "") =>
        new(name, (subject, input) => behavior(subject, input));

    public static Behavior<TSubject, (T1, T2), Nothing> Behavior<TSubject, T1, T2>(
        Action<TSubject, T1, T2> behavior, [CallerMemberName] string name = "") =>
        new(name, (subject, input) => { behavior(subject, input.Item1, input.Item2); return Task.FromResult(default(Nothing)); });

    public static Behavior<TSubject, (T1, T2), TOutput> Behavior<TSubject, T1, T2, TOutput>(
        Func<TSubject, T1, T2, TOutput> behavior, [CallerMemberName] string name = "") =>
        new(name, (subject, input) => Task.FromResult(behavior(subject, input.Item1, input.Item2)));

    public static Behavior<TSubject, (T1, T2), Nothing> Behavior<TSubject, T1, T2>(
        Func<TSubject, T1, T2, Task> behavior, [CallerMemberName] string name = "") =>
        new(name, async (subject, input) => { await behavior(subject, input.Item1, input.Item2); return default; });

    public static Behavior<TSubject, (T1, T2), TOutput> Behavior<TSubject, T1, T2, TOutput>(
        Func<TSubject, T1, T2, Task<TOutput>> behavior, [CallerMemberName] string name = "") =>
        new(name, (subject, input) => behavior(subject, input.Item1, input.Item2));

    public static Behavior<TSubject, (T1, T2, T3), Nothing> Behavior<TSubject, T1, T2, T3>(
        Action<TSubject, T1, T2, T3> behavior, [CallerMemberName] string name = "") =>
        new(name, (subject, input) => { behavior(subject, input.Item1, input.Item2, input.Item3); return Task.FromResult(default(Nothing)); });

    public static Behavior<TSubject, (T1, T2, T3), TOutput> Behavior<TSubject, T1, T2, T3, TOutput>(
        Func<TSubject, T1, T2, T3, TOutput> behavior, [CallerMemberName] string name = "") =>
        new(name, (subject, input) => Task.FromResult(behavior(subject, input.Item1, input.Item2, input.Item3)));

    public static Behavior<TSubject, (T1, T2, T3), Nothing> Behavior<TSubject, T1, T2, T3>(
        Func<TSubject, T1, T2, T3, Task> behavior, [CallerMemberName] string name = "") =>
        new(name, async (subject, input) => { await behavior(subject, input.Item1, input.Item2, input.Item3); return default; });

    public static Behavior<TSubject, (T1, T2, T3), TOutput> Behavior<TSubject, T1, T2, T3, TOutput>(
        Func<TSubject, T1, T2, T3, Task<TOutput>> behavior, [CallerMemberName] string name = "") =>
        new(name, (subject, input) => behavior(subject, input.Item1, input.Item2, input.Item3));

}
