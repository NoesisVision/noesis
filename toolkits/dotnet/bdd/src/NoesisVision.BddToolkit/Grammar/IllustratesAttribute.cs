using NoesisVision.Annotations.Logical;

namespace NoesisVision.BddToolkit.Grammar;

/// <summary>The call that names what a scenario illustrates: a rule or a manual process.</summary>
[AttributeUsage(AttributeTargets.Method, Inherited = false)]
[ValueObject]
public sealed class IllustratesAttribute : Attribute;
