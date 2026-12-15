using Microsoft.CodeAnalysis;
using NoesisVision.Annotations.Logical;

namespace NoesisVision.BddToolkit.Analyzers;

/// <summary>
/// The rules of the analyzers. A spec that the scan cannot read, or that fails as soon as it runs,
/// is a compile error; the message says what is wrong with this spec.
/// </summary>
[ValueObject]
internal static class Descriptors
{
    private const string Category = "NoesisVision.BddToolkit";

    public static readonly DiagnosticDescriptor ScenarioNotReadable = Error("BDD101",
        "A scenario is the one value its test method returns, built of the steps of the toolkit");

    public static readonly DiagnosticDescriptor NotADeclaringField = Error("BDD102",
        "A rule, manual process, actor or behavior is a static readonly field initialized by Bdd.*, and is named by that field");

    public static readonly DiagnosticDescriptor TextNotReadable = Error("BDD103",
        "A step text is a string literal, or an interpolated string whose holes are parameters of the test method, constants or static members");

    public static readonly DiagnosticDescriptor BehaviorNotOneCall = Error("BDD104",
        "The lambda of Bdd.Behavior is one call of a method on its first parameter");

    public static readonly DiagnosticDescriptor NotAConstantName = Error("BDD105",
        "A given name is a constant and a valid element name, and the kind of a rule is a member of RuleKind");

    public static readonly DiagnosticDescriptor NotAUseCase = Error("BDD106",
        "Bdd.Behavior(method) names a public static method of an [ApplicationService] class that returns the use case of the field's type");

    public static readonly DiagnosticDescriptor SubjectOfAnotherType = Error("BDD107",
        "On(subject) is given a value of the type the behavior of the rule runs on");

    private static DiagnosticDescriptor Error(string id, string title) =>
        new(id, title, "{0}", Category, DiagnosticSeverity.Error, isEnabledByDefault: true, description: title + ".");
}
