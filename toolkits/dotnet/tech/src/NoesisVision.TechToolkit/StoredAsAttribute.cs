using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit;

/// <summary>
/// The name that the database keeps for the member of an enum. It stays when the member is renamed, so that the rows
/// written before stay readable.
/// </summary>
[TechnicalService]
[AttributeUsage(AttributeTargets.Field)]
public sealed class StoredAsAttribute(string name) : Attribute
{
    public string Name { get; } = name;
}
