using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Persistence.PostgreSql;

/// <summary>A window of the <c>window</c> clause: <c>.Over(w)</c> and <c>.Window(w)</c>.</summary>
[ValueObject]
public sealed class NamedWindow
{
    private readonly WindowSpecification _specification;

    internal NamedWindow(string name, WindowSpecification specification) => (Name, _specification) = (name, specification);

    internal string Name { get; }

    internal string Declaration => $"{Name} as ({_specification.Text})";
}
