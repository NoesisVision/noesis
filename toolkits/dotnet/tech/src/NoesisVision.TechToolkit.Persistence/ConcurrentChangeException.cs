using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Persistence;

/// <summary>Someone else changed the resource after it was read. Nothing was saved. Load it again and retry.</summary>
[ValueObject]
public sealed class ConcurrentChangeException(string resource, object id)
    : Exception($"{resource} '{id}' was changed by another request.")
{
    public string Resource { get; } = resource;
    public object Id { get; } = id;
}
