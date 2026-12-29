using System.Collections.Concurrent;
using System.Reflection;
using System.Runtime.CompilerServices;
using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Persistence.PostgreSql;

[TechnicalService]
internal static class StatementCache
{
    private static readonly ConcurrentDictionary<Func<Statement>, Statement> Statements = new();

    public static Statement Of(Func<Statement> build) =>
        Statements.TryGetValue(build, out var statement) ? statement : Statements.GetOrAdd(WithoutCaptures(build), static create => create());

    public static Statement Of<TVariant>(TVariant variant, Func<TVariant, Statement> build) where TVariant : notnull =>
        Variants<TVariant>.Statements.TryGetValue((build, variant), out var statement)
            ? statement
            : Variants<TVariant>.Statements.GetOrAdd((WithoutCaptures(build), variant), static key => key.Build(key.Variant));

    private static TBuild WithoutCaptures<TBuild>(TBuild build) where TBuild : Delegate =>
        build.Target is null || IsWithoutCaptures(build.Target.GetType())
            ? build
            : throw new DesignError(
                "A cached statement cannot use variables from around it, because it is built once. Write a value that changes as Param<…>(\"…\").");

    // A lambda that uses only members of its object is a method of that object, not of a class that the compiler makes.
    private static bool IsWithoutCaptures(Type closure) =>
        closure.IsDefined(typeof(CompilerGeneratedAttribute), inherit: false)
        && closure.GetFields(BindingFlags.Instance | BindingFlags.Public | BindingFlags.NonPublic).Length == 0;

    [TechnicalService]
    private static class Variants<TVariant> where TVariant : notnull
    {
        public static readonly ConcurrentDictionary<(Func<TVariant, Statement> Build, TVariant Variant), Statement> Statements = new();
    }
}
