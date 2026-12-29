using NoesisVision.Annotations.Logical;

namespace NoesisVision.BddToolkit;

/// <summary>A sequence of behaviors that people run, one after another. Any behavior can take part.</summary>
[ValueObject]
public sealed record ManualProcess(string Name)
{
    public override string ToString() => Name;
}
