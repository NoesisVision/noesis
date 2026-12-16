using NoesisVision.Annotations.Logical;

namespace NoesisVision.BddToolkit.Grammar;

/// <summary>
/// What a factory method of <see cref="Bdd"/> declares. The grammar of a spec is marked on the
/// toolkit's own API: the C# parser and the analyzers know the toolkit by these attributes, not by
/// the names or the number of its methods.
/// </summary>
[ValueObject]
public enum SpecElement
{
    Rule,
    ManualProcess,
    Actor,
    Behavior
}
