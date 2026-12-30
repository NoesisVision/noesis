using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit;

/// <summary>
/// Data that was read, from the database or from another system, breaks a rule. Repeating the request does not help:
/// someone has to repair the data. The message is for the log.
/// </summary>
[ValueObject]
public class CorruptedDataError : Exception
{
    /// <summary>The kind of the resource whose data is corrupted, or null when it is not known.</summary>
    public string? Resource { get; }

    /// <summary>The id of the resource whose data is corrupted, or null when it is not known.</summary>
    public object? Id { get; }

    /// <summary>Takes the message as it is. <see cref="ReadData.Of"/> adds the resource.</summary>
    public CorruptedDataError(string message) : base(message) { }

    /// <summary>Names the resource and its id, e.g. <c>The data of Order '6f1b…' is corrupted: An agreed price has no currency.</c></summary>
    public CorruptedDataError(string resource, object id, Exception cause)
        : base($"The data of {resource} '{id}' is corrupted: {cause.Message}", cause) =>
        (Resource, Id) = (resource, id);
}
