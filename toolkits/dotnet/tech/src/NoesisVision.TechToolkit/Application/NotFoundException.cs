using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Application;

/// <summary>
/// A command or a query names a resource that does not exist: <c>AddErrorHandling</c> answers 404 and writes the message
/// to the log.
/// </summary>
[ValueObject]
public sealed class NotFoundException : Exception
{
    /// <summary>Names the resource and its id, e.g. <c>Order '6f1b…' was not found.</c></summary>
    public NotFoundException(string resource, object id)
        : this($"{resource} '{id}' was not found.")
    {
    }

    /// <summary>Takes the message as it is, e.g. when a test turns a 404 back into the exception.</summary>
    public NotFoundException(string message)
        : base(message)
    {
    }
}
