using System.Linq.Expressions;
using System.Reflection;
using System.Runtime.CompilerServices;

namespace BddToolkit;

// One factory for each shape of a behavior of a building block: 0 to 3 inputs, with or without
// output, sync or async. All of them give the same Behavior<TSubject, TInput, TOutput>: several
// inputs become one tuple. The lambda is an expression, so that the behavior knows the one method
// it calls on the block: a behavior is that method, however many fields declare it.
public static partial class Bdd
{
    public static Behavior<TSubject, Nothing, Nothing> Behavior<TSubject>(
        Expression<Action<TSubject>> behavior, [CallerMemberName] string name = "") =>
        Of<TSubject, Nothing, Nothing, Action<TSubject>>(behavior, name,
            compiled => (subject, input) => { compiled(subject); return Task.FromResult(default(Nothing)); });

    public static Behavior<TSubject, Nothing, TOutput> Behavior<TSubject, TOutput>(
        Expression<Func<TSubject, TOutput>> behavior, [CallerMemberName] string name = "") =>
        Of<TSubject, Nothing, TOutput, Func<TSubject, TOutput>>(behavior, name,
            compiled => (subject, input) => Task.FromResult(compiled(subject)));

    public static Behavior<TSubject, Nothing, Nothing> Behavior<TSubject>(
        Expression<Func<TSubject, Task>> behavior, [CallerMemberName] string name = "") =>
        Of<TSubject, Nothing, Nothing, Func<TSubject, Task>>(behavior, name,
            compiled => async (subject, input) => { await compiled(subject); return default; });

    public static Behavior<TSubject, Nothing, TOutput> Behavior<TSubject, TOutput>(
        Expression<Func<TSubject, Task<TOutput>>> behavior, [CallerMemberName] string name = "") =>
        Of<TSubject, Nothing, TOutput, Func<TSubject, Task<TOutput>>>(behavior, name,
            compiled => (subject, input) => compiled(subject));

    public static Behavior<TSubject, T1, Nothing> Behavior<TSubject, T1>(
        Expression<Action<TSubject, T1>> behavior, [CallerMemberName] string name = "") =>
        Of<TSubject, T1, Nothing, Action<TSubject, T1>>(behavior, name,
            compiled => (subject, input) => { compiled(subject, input); return Task.FromResult(default(Nothing)); });

    public static Behavior<TSubject, T1, TOutput> Behavior<TSubject, T1, TOutput>(
        Expression<Func<TSubject, T1, TOutput>> behavior, [CallerMemberName] string name = "") =>
        Of<TSubject, T1, TOutput, Func<TSubject, T1, TOutput>>(behavior, name,
            compiled => (subject, input) => Task.FromResult(compiled(subject, input)));

    public static Behavior<TSubject, T1, Nothing> Behavior<TSubject, T1>(
        Expression<Func<TSubject, T1, Task>> behavior, [CallerMemberName] string name = "") =>
        Of<TSubject, T1, Nothing, Func<TSubject, T1, Task>>(behavior, name,
            compiled => async (subject, input) => { await compiled(subject, input); return default; });

    public static Behavior<TSubject, T1, TOutput> Behavior<TSubject, T1, TOutput>(
        Expression<Func<TSubject, T1, Task<TOutput>>> behavior, [CallerMemberName] string name = "") =>
        Of<TSubject, T1, TOutput, Func<TSubject, T1, Task<TOutput>>>(behavior, name,
            compiled => (subject, input) => compiled(subject, input));

    public static Behavior<TSubject, (T1, T2), Nothing> Behavior<TSubject, T1, T2>(
        Expression<Action<TSubject, T1, T2>> behavior, [CallerMemberName] string name = "") =>
        Of<TSubject, (T1, T2), Nothing, Action<TSubject, T1, T2>>(behavior, name,
            compiled => (subject, input) => { compiled(subject, input.Item1, input.Item2); return Task.FromResult(default(Nothing)); });

    public static Behavior<TSubject, (T1, T2), TOutput> Behavior<TSubject, T1, T2, TOutput>(
        Expression<Func<TSubject, T1, T2, TOutput>> behavior, [CallerMemberName] string name = "") =>
        Of<TSubject, (T1, T2), TOutput, Func<TSubject, T1, T2, TOutput>>(behavior, name,
            compiled => (subject, input) => Task.FromResult(compiled(subject, input.Item1, input.Item2)));

    public static Behavior<TSubject, (T1, T2), Nothing> Behavior<TSubject, T1, T2>(
        Expression<Func<TSubject, T1, T2, Task>> behavior, [CallerMemberName] string name = "") =>
        Of<TSubject, (T1, T2), Nothing, Func<TSubject, T1, T2, Task>>(behavior, name,
            compiled => async (subject, input) => { await compiled(subject, input.Item1, input.Item2); return default; });

    public static Behavior<TSubject, (T1, T2), TOutput> Behavior<TSubject, T1, T2, TOutput>(
        Expression<Func<TSubject, T1, T2, Task<TOutput>>> behavior, [CallerMemberName] string name = "") =>
        Of<TSubject, (T1, T2), TOutput, Func<TSubject, T1, T2, Task<TOutput>>>(behavior, name,
            compiled => (subject, input) => compiled(subject, input.Item1, input.Item2));

    public static Behavior<TSubject, (T1, T2, T3), Nothing> Behavior<TSubject, T1, T2, T3>(
        Expression<Action<TSubject, T1, T2, T3>> behavior, [CallerMemberName] string name = "") =>
        Of<TSubject, (T1, T2, T3), Nothing, Action<TSubject, T1, T2, T3>>(behavior, name,
            compiled => (subject, input) => { compiled(subject, input.Item1, input.Item2, input.Item3); return Task.FromResult(default(Nothing)); });

    public static Behavior<TSubject, (T1, T2, T3), TOutput> Behavior<TSubject, T1, T2, T3, TOutput>(
        Expression<Func<TSubject, T1, T2, T3, TOutput>> behavior, [CallerMemberName] string name = "") =>
        Of<TSubject, (T1, T2, T3), TOutput, Func<TSubject, T1, T2, T3, TOutput>>(behavior, name,
            compiled => (subject, input) => Task.FromResult(compiled(subject, input.Item1, input.Item2, input.Item3)));

    public static Behavior<TSubject, (T1, T2, T3), Nothing> Behavior<TSubject, T1, T2, T3>(
        Expression<Func<TSubject, T1, T2, T3, Task>> behavior, [CallerMemberName] string name = "") =>
        Of<TSubject, (T1, T2, T3), Nothing, Func<TSubject, T1, T2, T3, Task>>(behavior, name,
            compiled => async (subject, input) => { await compiled(subject, input.Item1, input.Item2, input.Item3); return default; });

    public static Behavior<TSubject, (T1, T2, T3), TOutput> Behavior<TSubject, T1, T2, T3, TOutput>(
        Expression<Func<TSubject, T1, T2, T3, Task<TOutput>>> behavior, [CallerMemberName] string name = "") =>
        Of<TSubject, (T1, T2, T3), TOutput, Func<TSubject, T1, T2, T3, Task<TOutput>>>(behavior, name,
            compiled => (subject, input) => compiled(subject, input.Item1, input.Item2, input.Item3));

    private static Behavior<TSubject, TInput, TOutput> Of<TSubject, TInput, TOutput, TDelegate>(
        Expression<TDelegate> behavior, string name, Func<TDelegate, Func<TSubject, TInput, Task<TOutput>>> invoke)
        where TDelegate : Delegate =>
        new(name, CalledMethod(behavior, name), invoke(behavior.Compile()));

    /// <summary>The method of the block that the lambda calls: its body is one call on its first parameter.</summary>
    private static MethodInfo CalledMethod(LambdaExpression behavior, string name)
    {
        var body = behavior.Body is UnaryExpression { NodeType: ExpressionType.Convert } convert
            ? convert.Operand
            : behavior.Body;
        return body is MethodCallExpression call && call.Object == behavior.Parameters[0]
            ? call.Method
            : throw new BehaviorNotOneCall(
                $"The behavior {name} must be one call of a method on its first parameter, not {behavior.Body}.");
    }
}
