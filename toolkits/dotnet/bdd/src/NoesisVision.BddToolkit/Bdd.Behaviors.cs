using System.Linq.Expressions;
using System.Runtime.CompilerServices;
using NoesisVision.BddToolkit.Grammar;

namespace NoesisVision.BddToolkit;

// A behavior of a building block: a lambda that makes one call on its first parameter, the
// block. Several inputs become one tuple. The lambda is an expression, so that the behavior
// knows the one method it calls: a behavior is that method, however many fields declare it.
public static partial class Bdd
{
    [Declares(SpecElement.Behavior)]
    public static Behavior<TSubject, Nothing, Nothing> Behavior<TSubject>(
        Expression<Action<TSubject>> behavior, [CallerMemberName] string field = "") =>
        Of<TSubject, Nothing, Nothing, Action<TSubject>>(behavior, field,
            compiled => (subject, input) => { compiled(subject); return Task.FromResult(default(Nothing)); });

    [Declares(SpecElement.Behavior)]
    public static Behavior<TSubject, Nothing, TOutput> Behavior<TSubject, TOutput>(
        Expression<Func<TSubject, TOutput>> behavior, [CallerMemberName] string field = "") =>
        Of<TSubject, Nothing, TOutput, Func<TSubject, TOutput>>(behavior, field,
            compiled => (subject, input) => Task.FromResult(compiled(subject)));

    [Declares(SpecElement.Behavior)]
    public static Behavior<TSubject, Nothing, Nothing> Behavior<TSubject>(
        Expression<Func<TSubject, Task>> behavior, [CallerMemberName] string field = "") =>
        Of<TSubject, Nothing, Nothing, Func<TSubject, Task>>(behavior, field,
            compiled => async (subject, input) => { await compiled(subject); return default(Nothing); });

    [Declares(SpecElement.Behavior)]
    public static Behavior<TSubject, Nothing, TOutput> Behavior<TSubject, TOutput>(
        Expression<Func<TSubject, Task<TOutput>>> behavior, [CallerMemberName] string field = "") =>
        Of<TSubject, Nothing, TOutput, Func<TSubject, Task<TOutput>>>(behavior, field,
            compiled => (subject, input) => compiled(subject));

    [Declares(SpecElement.Behavior)]
    public static Behavior<TSubject, Nothing, Nothing> Behavior<TSubject>(
        Expression<Func<TSubject, ValueTask>> behavior, [CallerMemberName] string field = "") =>
        Of<TSubject, Nothing, Nothing, Func<TSubject, ValueTask>>(behavior, field,
            compiled => async (subject, input) => { await compiled(subject); return default(Nothing); });

    [Declares(SpecElement.Behavior)]
    public static Behavior<TSubject, Nothing, TOutput> Behavior<TSubject, TOutput>(
        Expression<Func<TSubject, ValueTask<TOutput>>> behavior, [CallerMemberName] string field = "") =>
        Of<TSubject, Nothing, TOutput, Func<TSubject, ValueTask<TOutput>>>(behavior, field,
            compiled => (subject, input) => compiled(subject).AsTask());

    [Declares(SpecElement.Behavior)]
    public static Behavior<TSubject, T1, Nothing> Behavior<TSubject, T1>(
        Expression<Action<TSubject, T1>> behavior, [CallerMemberName] string field = "") =>
        Of<TSubject, T1, Nothing, Action<TSubject, T1>>(behavior, field,
            compiled => (subject, input) => { compiled(subject, input); return Task.FromResult(default(Nothing)); });

    [Declares(SpecElement.Behavior)]
    public static Behavior<TSubject, T1, TOutput> Behavior<TSubject, T1, TOutput>(
        Expression<Func<TSubject, T1, TOutput>> behavior, [CallerMemberName] string field = "") =>
        Of<TSubject, T1, TOutput, Func<TSubject, T1, TOutput>>(behavior, field,
            compiled => (subject, input) => Task.FromResult(compiled(subject, input)));

    [Declares(SpecElement.Behavior)]
    public static Behavior<TSubject, T1, Nothing> Behavior<TSubject, T1>(
        Expression<Func<TSubject, T1, Task>> behavior, [CallerMemberName] string field = "") =>
        Of<TSubject, T1, Nothing, Func<TSubject, T1, Task>>(behavior, field,
            compiled => async (subject, input) => { await compiled(subject, input); return default(Nothing); });

    [Declares(SpecElement.Behavior)]
    public static Behavior<TSubject, T1, TOutput> Behavior<TSubject, T1, TOutput>(
        Expression<Func<TSubject, T1, Task<TOutput>>> behavior, [CallerMemberName] string field = "") =>
        Of<TSubject, T1, TOutput, Func<TSubject, T1, Task<TOutput>>>(behavior, field,
            compiled => (subject, input) => compiled(subject, input));

    [Declares(SpecElement.Behavior)]
    public static Behavior<TSubject, T1, Nothing> Behavior<TSubject, T1>(
        Expression<Func<TSubject, T1, ValueTask>> behavior, [CallerMemberName] string field = "") =>
        Of<TSubject, T1, Nothing, Func<TSubject, T1, ValueTask>>(behavior, field,
            compiled => async (subject, input) => { await compiled(subject, input); return default(Nothing); });

    [Declares(SpecElement.Behavior)]
    public static Behavior<TSubject, T1, TOutput> Behavior<TSubject, T1, TOutput>(
        Expression<Func<TSubject, T1, ValueTask<TOutput>>> behavior, [CallerMemberName] string field = "") =>
        Of<TSubject, T1, TOutput, Func<TSubject, T1, ValueTask<TOutput>>>(behavior, field,
            compiled => (subject, input) => compiled(subject, input).AsTask());

    [Declares(SpecElement.Behavior)]
    public static Behavior<TSubject, (T1, T2), Nothing> Behavior<TSubject, T1, T2>(
        Expression<Action<TSubject, T1, T2>> behavior, [CallerMemberName] string field = "") =>
        Of<TSubject, (T1, T2), Nothing, Action<TSubject, T1, T2>>(behavior, field,
            compiled => (subject, input) => { compiled(subject, input.Item1, input.Item2); return Task.FromResult(default(Nothing)); });

    [Declares(SpecElement.Behavior)]
    public static Behavior<TSubject, (T1, T2), TOutput> Behavior<TSubject, T1, T2, TOutput>(
        Expression<Func<TSubject, T1, T2, TOutput>> behavior, [CallerMemberName] string field = "") =>
        Of<TSubject, (T1, T2), TOutput, Func<TSubject, T1, T2, TOutput>>(behavior, field,
            compiled => (subject, input) => Task.FromResult(compiled(subject, input.Item1, input.Item2)));

    [Declares(SpecElement.Behavior)]
    public static Behavior<TSubject, (T1, T2), Nothing> Behavior<TSubject, T1, T2>(
        Expression<Func<TSubject, T1, T2, Task>> behavior, [CallerMemberName] string field = "") =>
        Of<TSubject, (T1, T2), Nothing, Func<TSubject, T1, T2, Task>>(behavior, field,
            compiled => async (subject, input) => { await compiled(subject, input.Item1, input.Item2); return default(Nothing); });

    [Declares(SpecElement.Behavior)]
    public static Behavior<TSubject, (T1, T2), TOutput> Behavior<TSubject, T1, T2, TOutput>(
        Expression<Func<TSubject, T1, T2, Task<TOutput>>> behavior, [CallerMemberName] string field = "") =>
        Of<TSubject, (T1, T2), TOutput, Func<TSubject, T1, T2, Task<TOutput>>>(behavior, field,
            compiled => (subject, input) => compiled(subject, input.Item1, input.Item2));

    [Declares(SpecElement.Behavior)]
    public static Behavior<TSubject, (T1, T2), Nothing> Behavior<TSubject, T1, T2>(
        Expression<Func<TSubject, T1, T2, ValueTask>> behavior, [CallerMemberName] string field = "") =>
        Of<TSubject, (T1, T2), Nothing, Func<TSubject, T1, T2, ValueTask>>(behavior, field,
            compiled => async (subject, input) => { await compiled(subject, input.Item1, input.Item2); return default(Nothing); });

    [Declares(SpecElement.Behavior)]
    public static Behavior<TSubject, (T1, T2), TOutput> Behavior<TSubject, T1, T2, TOutput>(
        Expression<Func<TSubject, T1, T2, ValueTask<TOutput>>> behavior, [CallerMemberName] string field = "") =>
        Of<TSubject, (T1, T2), TOutput, Func<TSubject, T1, T2, ValueTask<TOutput>>>(behavior, field,
            compiled => (subject, input) => compiled(subject, input.Item1, input.Item2).AsTask());

    [Declares(SpecElement.Behavior)]
    public static Behavior<TSubject, (T1, T2, T3), Nothing> Behavior<TSubject, T1, T2, T3>(
        Expression<Action<TSubject, T1, T2, T3>> behavior, [CallerMemberName] string field = "") =>
        Of<TSubject, (T1, T2, T3), Nothing, Action<TSubject, T1, T2, T3>>(behavior, field,
            compiled => (subject, input) => { compiled(subject, input.Item1, input.Item2, input.Item3); return Task.FromResult(default(Nothing)); });

    [Declares(SpecElement.Behavior)]
    public static Behavior<TSubject, (T1, T2, T3), TOutput> Behavior<TSubject, T1, T2, T3, TOutput>(
        Expression<Func<TSubject, T1, T2, T3, TOutput>> behavior, [CallerMemberName] string field = "") =>
        Of<TSubject, (T1, T2, T3), TOutput, Func<TSubject, T1, T2, T3, TOutput>>(behavior, field,
            compiled => (subject, input) => Task.FromResult(compiled(subject, input.Item1, input.Item2, input.Item3)));

    [Declares(SpecElement.Behavior)]
    public static Behavior<TSubject, (T1, T2, T3), Nothing> Behavior<TSubject, T1, T2, T3>(
        Expression<Func<TSubject, T1, T2, T3, Task>> behavior, [CallerMemberName] string field = "") =>
        Of<TSubject, (T1, T2, T3), Nothing, Func<TSubject, T1, T2, T3, Task>>(behavior, field,
            compiled => async (subject, input) => { await compiled(subject, input.Item1, input.Item2, input.Item3); return default(Nothing); });

    [Declares(SpecElement.Behavior)]
    public static Behavior<TSubject, (T1, T2, T3), TOutput> Behavior<TSubject, T1, T2, T3, TOutput>(
        Expression<Func<TSubject, T1, T2, T3, Task<TOutput>>> behavior, [CallerMemberName] string field = "") =>
        Of<TSubject, (T1, T2, T3), TOutput, Func<TSubject, T1, T2, T3, Task<TOutput>>>(behavior, field,
            compiled => (subject, input) => compiled(subject, input.Item1, input.Item2, input.Item3));

    [Declares(SpecElement.Behavior)]
    public static Behavior<TSubject, (T1, T2, T3), Nothing> Behavior<TSubject, T1, T2, T3>(
        Expression<Func<TSubject, T1, T2, T3, ValueTask>> behavior, [CallerMemberName] string field = "") =>
        Of<TSubject, (T1, T2, T3), Nothing, Func<TSubject, T1, T2, T3, ValueTask>>(behavior, field,
            compiled => async (subject, input) => { await compiled(subject, input.Item1, input.Item2, input.Item3); return default(Nothing); });

    [Declares(SpecElement.Behavior)]
    public static Behavior<TSubject, (T1, T2, T3), TOutput> Behavior<TSubject, T1, T2, T3, TOutput>(
        Expression<Func<TSubject, T1, T2, T3, ValueTask<TOutput>>> behavior, [CallerMemberName] string field = "") =>
        Of<TSubject, (T1, T2, T3), TOutput, Func<TSubject, T1, T2, T3, ValueTask<TOutput>>>(behavior, field,
            compiled => (subject, input) => compiled(subject, input.Item1, input.Item2, input.Item3).AsTask());

    [Declares(SpecElement.Behavior)]
    public static Behavior<TSubject, (T1, T2, T3, T4), Nothing> Behavior<TSubject, T1, T2, T3, T4>(
        Expression<Action<TSubject, T1, T2, T3, T4>> behavior, [CallerMemberName] string field = "") =>
        Of<TSubject, (T1, T2, T3, T4), Nothing, Action<TSubject, T1, T2, T3, T4>>(behavior, field,
            compiled => (subject, input) => { compiled(subject, input.Item1, input.Item2, input.Item3, input.Item4); return Task.FromResult(default(Nothing)); });

    [Declares(SpecElement.Behavior)]
    public static Behavior<TSubject, (T1, T2, T3, T4), TOutput> Behavior<TSubject, T1, T2, T3, T4, TOutput>(
        Expression<Func<TSubject, T1, T2, T3, T4, TOutput>> behavior, [CallerMemberName] string field = "") =>
        Of<TSubject, (T1, T2, T3, T4), TOutput, Func<TSubject, T1, T2, T3, T4, TOutput>>(behavior, field,
            compiled => (subject, input) => Task.FromResult(compiled(subject, input.Item1, input.Item2, input.Item3, input.Item4)));

    [Declares(SpecElement.Behavior)]
    public static Behavior<TSubject, (T1, T2, T3, T4), Nothing> Behavior<TSubject, T1, T2, T3, T4>(
        Expression<Func<TSubject, T1, T2, T3, T4, Task>> behavior, [CallerMemberName] string field = "") =>
        Of<TSubject, (T1, T2, T3, T4), Nothing, Func<TSubject, T1, T2, T3, T4, Task>>(behavior, field,
            compiled => async (subject, input) => { await compiled(subject, input.Item1, input.Item2, input.Item3, input.Item4); return default(Nothing); });

    [Declares(SpecElement.Behavior)]
    public static Behavior<TSubject, (T1, T2, T3, T4), TOutput> Behavior<TSubject, T1, T2, T3, T4, TOutput>(
        Expression<Func<TSubject, T1, T2, T3, T4, Task<TOutput>>> behavior, [CallerMemberName] string field = "") =>
        Of<TSubject, (T1, T2, T3, T4), TOutput, Func<TSubject, T1, T2, T3, T4, Task<TOutput>>>(behavior, field,
            compiled => (subject, input) => compiled(subject, input.Item1, input.Item2, input.Item3, input.Item4));

    [Declares(SpecElement.Behavior)]
    public static Behavior<TSubject, (T1, T2, T3, T4), Nothing> Behavior<TSubject, T1, T2, T3, T4>(
        Expression<Func<TSubject, T1, T2, T3, T4, ValueTask>> behavior, [CallerMemberName] string field = "") =>
        Of<TSubject, (T1, T2, T3, T4), Nothing, Func<TSubject, T1, T2, T3, T4, ValueTask>>(behavior, field,
            compiled => async (subject, input) => { await compiled(subject, input.Item1, input.Item2, input.Item3, input.Item4); return default(Nothing); });

    [Declares(SpecElement.Behavior)]
    public static Behavior<TSubject, (T1, T2, T3, T4), TOutput> Behavior<TSubject, T1, T2, T3, T4, TOutput>(
        Expression<Func<TSubject, T1, T2, T3, T4, ValueTask<TOutput>>> behavior, [CallerMemberName] string field = "") =>
        Of<TSubject, (T1, T2, T3, T4), TOutput, Func<TSubject, T1, T2, T3, T4, ValueTask<TOutput>>>(behavior, field,
            compiled => (subject, input) => compiled(subject, input.Item1, input.Item2, input.Item3, input.Item4).AsTask());

    [Declares(SpecElement.Behavior)]
    public static Behavior<TSubject, (T1, T2, T3, T4, T5), Nothing> Behavior<TSubject, T1, T2, T3, T4, T5>(
        Expression<Action<TSubject, T1, T2, T3, T4, T5>> behavior, [CallerMemberName] string field = "") =>
        Of<TSubject, (T1, T2, T3, T4, T5), Nothing, Action<TSubject, T1, T2, T3, T4, T5>>(behavior, field,
            compiled => (subject, input) => { compiled(subject, input.Item1, input.Item2, input.Item3, input.Item4, input.Item5); return Task.FromResult(default(Nothing)); });

    [Declares(SpecElement.Behavior)]
    public static Behavior<TSubject, (T1, T2, T3, T4, T5), TOutput> Behavior<TSubject, T1, T2, T3, T4, T5, TOutput>(
        Expression<Func<TSubject, T1, T2, T3, T4, T5, TOutput>> behavior, [CallerMemberName] string field = "") =>
        Of<TSubject, (T1, T2, T3, T4, T5), TOutput, Func<TSubject, T1, T2, T3, T4, T5, TOutput>>(behavior, field,
            compiled => (subject, input) => Task.FromResult(compiled(subject, input.Item1, input.Item2, input.Item3, input.Item4, input.Item5)));

    [Declares(SpecElement.Behavior)]
    public static Behavior<TSubject, (T1, T2, T3, T4, T5), Nothing> Behavior<TSubject, T1, T2, T3, T4, T5>(
        Expression<Func<TSubject, T1, T2, T3, T4, T5, Task>> behavior, [CallerMemberName] string field = "") =>
        Of<TSubject, (T1, T2, T3, T4, T5), Nothing, Func<TSubject, T1, T2, T3, T4, T5, Task>>(behavior, field,
            compiled => async (subject, input) => { await compiled(subject, input.Item1, input.Item2, input.Item3, input.Item4, input.Item5); return default(Nothing); });

    [Declares(SpecElement.Behavior)]
    public static Behavior<TSubject, (T1, T2, T3, T4, T5), TOutput> Behavior<TSubject, T1, T2, T3, T4, T5, TOutput>(
        Expression<Func<TSubject, T1, T2, T3, T4, T5, Task<TOutput>>> behavior, [CallerMemberName] string field = "") =>
        Of<TSubject, (T1, T2, T3, T4, T5), TOutput, Func<TSubject, T1, T2, T3, T4, T5, Task<TOutput>>>(behavior, field,
            compiled => (subject, input) => compiled(subject, input.Item1, input.Item2, input.Item3, input.Item4, input.Item5));

    [Declares(SpecElement.Behavior)]
    public static Behavior<TSubject, (T1, T2, T3, T4, T5), Nothing> Behavior<TSubject, T1, T2, T3, T4, T5>(
        Expression<Func<TSubject, T1, T2, T3, T4, T5, ValueTask>> behavior, [CallerMemberName] string field = "") =>
        Of<TSubject, (T1, T2, T3, T4, T5), Nothing, Func<TSubject, T1, T2, T3, T4, T5, ValueTask>>(behavior, field,
            compiled => async (subject, input) => { await compiled(subject, input.Item1, input.Item2, input.Item3, input.Item4, input.Item5); return default(Nothing); });

    [Declares(SpecElement.Behavior)]
    public static Behavior<TSubject, (T1, T2, T3, T4, T5), TOutput> Behavior<TSubject, T1, T2, T3, T4, T5, TOutput>(
        Expression<Func<TSubject, T1, T2, T3, T4, T5, ValueTask<TOutput>>> behavior, [CallerMemberName] string field = "") =>
        Of<TSubject, (T1, T2, T3, T4, T5), TOutput, Func<TSubject, T1, T2, T3, T4, T5, ValueTask<TOutput>>>(behavior, field,
            compiled => (subject, input) => compiled(subject, input.Item1, input.Item2, input.Item3, input.Item4, input.Item5).AsTask());

    [Declares(SpecElement.Behavior)]
    public static Behavior<TSubject, (T1, T2, T3, T4, T5, T6), Nothing> Behavior<TSubject, T1, T2, T3, T4, T5, T6>(
        Expression<Action<TSubject, T1, T2, T3, T4, T5, T6>> behavior, [CallerMemberName] string field = "") =>
        Of<TSubject, (T1, T2, T3, T4, T5, T6), Nothing, Action<TSubject, T1, T2, T3, T4, T5, T6>>(behavior, field,
            compiled => (subject, input) => { compiled(subject, input.Item1, input.Item2, input.Item3, input.Item4, input.Item5, input.Item6); return Task.FromResult(default(Nothing)); });

    [Declares(SpecElement.Behavior)]
    public static Behavior<TSubject, (T1, T2, T3, T4, T5, T6), TOutput> Behavior<TSubject, T1, T2, T3, T4, T5, T6, TOutput>(
        Expression<Func<TSubject, T1, T2, T3, T4, T5, T6, TOutput>> behavior, [CallerMemberName] string field = "") =>
        Of<TSubject, (T1, T2, T3, T4, T5, T6), TOutput, Func<TSubject, T1, T2, T3, T4, T5, T6, TOutput>>(behavior, field,
            compiled => (subject, input) => Task.FromResult(compiled(subject, input.Item1, input.Item2, input.Item3, input.Item4, input.Item5, input.Item6)));

    [Declares(SpecElement.Behavior)]
    public static Behavior<TSubject, (T1, T2, T3, T4, T5, T6), Nothing> Behavior<TSubject, T1, T2, T3, T4, T5, T6>(
        Expression<Func<TSubject, T1, T2, T3, T4, T5, T6, Task>> behavior, [CallerMemberName] string field = "") =>
        Of<TSubject, (T1, T2, T3, T4, T5, T6), Nothing, Func<TSubject, T1, T2, T3, T4, T5, T6, Task>>(behavior, field,
            compiled => async (subject, input) => { await compiled(subject, input.Item1, input.Item2, input.Item3, input.Item4, input.Item5, input.Item6); return default(Nothing); });

    [Declares(SpecElement.Behavior)]
    public static Behavior<TSubject, (T1, T2, T3, T4, T5, T6), TOutput> Behavior<TSubject, T1, T2, T3, T4, T5, T6, TOutput>(
        Expression<Func<TSubject, T1, T2, T3, T4, T5, T6, Task<TOutput>>> behavior, [CallerMemberName] string field = "") =>
        Of<TSubject, (T1, T2, T3, T4, T5, T6), TOutput, Func<TSubject, T1, T2, T3, T4, T5, T6, Task<TOutput>>>(behavior, field,
            compiled => (subject, input) => compiled(subject, input.Item1, input.Item2, input.Item3, input.Item4, input.Item5, input.Item6));

    [Declares(SpecElement.Behavior)]
    public static Behavior<TSubject, (T1, T2, T3, T4, T5, T6), Nothing> Behavior<TSubject, T1, T2, T3, T4, T5, T6>(
        Expression<Func<TSubject, T1, T2, T3, T4, T5, T6, ValueTask>> behavior, [CallerMemberName] string field = "") =>
        Of<TSubject, (T1, T2, T3, T4, T5, T6), Nothing, Func<TSubject, T1, T2, T3, T4, T5, T6, ValueTask>>(behavior, field,
            compiled => async (subject, input) => { await compiled(subject, input.Item1, input.Item2, input.Item3, input.Item4, input.Item5, input.Item6); return default(Nothing); });

    [Declares(SpecElement.Behavior)]
    public static Behavior<TSubject, (T1, T2, T3, T4, T5, T6), TOutput> Behavior<TSubject, T1, T2, T3, T4, T5, T6, TOutput>(
        Expression<Func<TSubject, T1, T2, T3, T4, T5, T6, ValueTask<TOutput>>> behavior, [CallerMemberName] string field = "") =>
        Of<TSubject, (T1, T2, T3, T4, T5, T6), TOutput, Func<TSubject, T1, T2, T3, T4, T5, T6, ValueTask<TOutput>>>(behavior, field,
            compiled => (subject, input) => compiled(subject, input.Item1, input.Item2, input.Item3, input.Item4, input.Item5, input.Item6).AsTask());

    [Declares(SpecElement.Behavior)]
    public static Behavior<TSubject, (T1, T2, T3, T4, T5, T6, T7), Nothing> Behavior<TSubject, T1, T2, T3, T4, T5, T6, T7>(
        Expression<Action<TSubject, T1, T2, T3, T4, T5, T6, T7>> behavior, [CallerMemberName] string field = "") =>
        Of<TSubject, (T1, T2, T3, T4, T5, T6, T7), Nothing, Action<TSubject, T1, T2, T3, T4, T5, T6, T7>>(behavior, field,
            compiled => (subject, input) => { compiled(subject, input.Item1, input.Item2, input.Item3, input.Item4, input.Item5, input.Item6, input.Item7); return Task.FromResult(default(Nothing)); });

    [Declares(SpecElement.Behavior)]
    public static Behavior<TSubject, (T1, T2, T3, T4, T5, T6, T7), TOutput> Behavior<TSubject, T1, T2, T3, T4, T5, T6, T7, TOutput>(
        Expression<Func<TSubject, T1, T2, T3, T4, T5, T6, T7, TOutput>> behavior, [CallerMemberName] string field = "") =>
        Of<TSubject, (T1, T2, T3, T4, T5, T6, T7), TOutput, Func<TSubject, T1, T2, T3, T4, T5, T6, T7, TOutput>>(behavior, field,
            compiled => (subject, input) => Task.FromResult(compiled(subject, input.Item1, input.Item2, input.Item3, input.Item4, input.Item5, input.Item6, input.Item7)));

    [Declares(SpecElement.Behavior)]
    public static Behavior<TSubject, (T1, T2, T3, T4, T5, T6, T7), Nothing> Behavior<TSubject, T1, T2, T3, T4, T5, T6, T7>(
        Expression<Func<TSubject, T1, T2, T3, T4, T5, T6, T7, Task>> behavior, [CallerMemberName] string field = "") =>
        Of<TSubject, (T1, T2, T3, T4, T5, T6, T7), Nothing, Func<TSubject, T1, T2, T3, T4, T5, T6, T7, Task>>(behavior, field,
            compiled => async (subject, input) => { await compiled(subject, input.Item1, input.Item2, input.Item3, input.Item4, input.Item5, input.Item6, input.Item7); return default(Nothing); });

    [Declares(SpecElement.Behavior)]
    public static Behavior<TSubject, (T1, T2, T3, T4, T5, T6, T7), TOutput> Behavior<TSubject, T1, T2, T3, T4, T5, T6, T7, TOutput>(
        Expression<Func<TSubject, T1, T2, T3, T4, T5, T6, T7, Task<TOutput>>> behavior, [CallerMemberName] string field = "") =>
        Of<TSubject, (T1, T2, T3, T4, T5, T6, T7), TOutput, Func<TSubject, T1, T2, T3, T4, T5, T6, T7, Task<TOutput>>>(behavior, field,
            compiled => (subject, input) => compiled(subject, input.Item1, input.Item2, input.Item3, input.Item4, input.Item5, input.Item6, input.Item7));

    [Declares(SpecElement.Behavior)]
    public static Behavior<TSubject, (T1, T2, T3, T4, T5, T6, T7), Nothing> Behavior<TSubject, T1, T2, T3, T4, T5, T6, T7>(
        Expression<Func<TSubject, T1, T2, T3, T4, T5, T6, T7, ValueTask>> behavior, [CallerMemberName] string field = "") =>
        Of<TSubject, (T1, T2, T3, T4, T5, T6, T7), Nothing, Func<TSubject, T1, T2, T3, T4, T5, T6, T7, ValueTask>>(behavior, field,
            compiled => async (subject, input) => { await compiled(subject, input.Item1, input.Item2, input.Item3, input.Item4, input.Item5, input.Item6, input.Item7); return default(Nothing); });

    [Declares(SpecElement.Behavior)]
    public static Behavior<TSubject, (T1, T2, T3, T4, T5, T6, T7), TOutput> Behavior<TSubject, T1, T2, T3, T4, T5, T6, T7, TOutput>(
        Expression<Func<TSubject, T1, T2, T3, T4, T5, T6, T7, ValueTask<TOutput>>> behavior, [CallerMemberName] string field = "") =>
        Of<TSubject, (T1, T2, T3, T4, T5, T6, T7), TOutput, Func<TSubject, T1, T2, T3, T4, T5, T6, T7, ValueTask<TOutput>>>(behavior, field,
            compiled => (subject, input) => compiled(subject, input.Item1, input.Item2, input.Item3, input.Item4, input.Item5, input.Item6, input.Item7).AsTask());
}
