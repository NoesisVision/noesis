using NoesisVision.Annotations.Logical;
using System.Linq.Expressions;
using System.Reflection;
using System.Runtime.CompilerServices;
using NoesisVision.BddToolkit.Grammar;
using NoesisVision.BddToolkit.Shared;

namespace NoesisVision.BddToolkit;

/// <summary>
/// Entry point. A behavior, a rule, a manual process and an actor are static fields, and a
/// scenario is a test method. Each is named by its identifier as a sentence, unless the spec
/// gives the name: <c>Bdd.Actor("B2B client")</c>.
/// </summary>
[Factory]
public static partial class Bdd
{
    [Declares(SpecElement.Rule)]
    public static RuleBuilder Rule(RuleKind kind, string? name = null, [CallerMemberName] string field = "") =>
        new(kind, name ?? Sentence.FromIdentifier(field));

    [Declares(SpecElement.ManualProcess)]
    public static ManualProcess ManualProcess(string? name = null, [CallerMemberName] string field = "") =>
        new(name ?? Sentence.FromIdentifier(field));

    [Declares(SpecElement.Actor)]
    public static Actor Actor(string? name = null, [CallerMemberName] string field = "") =>
        new(name ?? Sentence.FromIdentifier(field));

    [ScenarioStart]
    public static NewScenario Scenario(string? name = null, [CallerMemberName] string method = "") =>
        new(name ?? Sentence.FromIdentifier(method));

    private static Behavior<TSubject, TInput, TOutput> Of<TSubject, TInput, TOutput, TDelegate>(
        Expression<TDelegate> behavior, string field, Func<TDelegate, Func<TSubject, TInput, Task<TOutput>>> invoke)
        where TDelegate : Delegate =>
        new(field, CalledMethod(behavior, field), invoke(behavior.Compile()));

    /// <summary>The method of the block that the lambda calls: its body is one call on its first parameter.</summary>
    private static MethodInfo CalledMethod(LambdaExpression behavior, string field)
    {
        var body = behavior.Body is UnaryExpression { NodeType: ExpressionType.Convert } convert
            ? convert.Operand
            : behavior.Body;
        return body is MethodCallExpression call && call.Object == behavior.Parameters[0]
            ? call.Method
            : throw new BehaviorNotOneCall(
                $"The behavior {field} must be one call of a method on its first parameter, not {behavior.Body}.");
    }
}
