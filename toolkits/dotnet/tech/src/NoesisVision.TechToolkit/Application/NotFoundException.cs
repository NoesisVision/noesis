using NoesisVision.Annotations.Logical;
using NoesisVision.TechToolkit.Domain;

namespace NoesisVision.TechToolkit.Application;

/// <summary>A command or a query names a resource that does not exist.</summary>
[ValueObject]
public sealed class NotFoundException : Exception
{
    /// <summary>Names the resource and its id, e.g. <c>Order '6f1b…' was not found.</c></summary>
    public NotFoundException(string resource, object id)
        : this($"{resource} '{ValueObjects.ValueOf(id)}' was not found.")
    {
    }

    /// <summary>Takes the message as it is.</summary>
    public NotFoundException(string message)
        : base(message)
    {
    }
}
