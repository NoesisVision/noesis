using NoesisVision.Annotations.Logical;

namespace NoesisVision.BddToolkit.Grammar;

/// <summary>The call a scenario starts with.</summary>
[AttributeUsage(AttributeTargets.Method, Inherited = false)]
[ValueObject]
public sealed class ScenarioStartAttribute : Attribute;
