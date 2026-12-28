using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Application;

/// <summary>
/// A command or a query names a resource that does not exist: <c>AddErrorHandling</c> answers 404, with the message as
/// the detail of the problem.
/// </summary>
[ValueObject]
public sealed class NotFoundException : Exception
{
    /// <summary>Names the resource and its id, e.g. <c>Order '6f1b…' was not found.</c></summary>
    public NotFoundException(string resource, object id)
        : this($"{resource} '{id}' was not found.")
    {
    }

    /// <summary>Takes the message as it is, e.g. the detail of a 404 problem that a test reads back.</summary>
    public NotFoundException(string message)
        : base(message)
    {
    }
}
