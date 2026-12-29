using NoesisVision.Annotations.Logical;

namespace NoesisVision.BddToolkit;

/// <summary>Someone who runs behaviors of the system.</summary>
[ValueObject]
public sealed record Actor(string Name)
{
    public override string ToString() => Name;
}
