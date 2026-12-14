namespace NoesisVision.Annotations.Logical;

/// <summary>Stands in for the annotation of the Noesis package: the toolkit matches it by full name.</summary>
[AttributeUsage(AttributeTargets.Method)]
public sealed class BehaviorAttribute(string name) : Attribute
{
    public string Name { get; } = name;
}
