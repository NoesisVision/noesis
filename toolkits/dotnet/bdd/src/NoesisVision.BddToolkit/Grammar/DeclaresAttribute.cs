using NoesisVision.Annotations.Logical;

namespace NoesisVision.BddToolkit.Grammar;

/// <summary>A factory method whose call, assigned to a field, declares an element of a spec.</summary>
[AttributeUsage(AttributeTargets.Method, Inherited = false)]
[ValueObject]
public sealed class DeclaresAttribute(SpecElement element) : Attribute
{
    public SpecElement Element { get; } = element;
}
