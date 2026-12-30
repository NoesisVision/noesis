using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Errors;

/// <summary>
/// The kinds of problems that the toolkit defines (the <c>type</c> member of RFC 9457). <c>AddErrorHandling(prefix)</c>
/// turns a kind, or any other relative <c>type</c>, into the application's stable identifier, e.g. <c>urn:shop:problems:not-found</c>. Clients decide by
/// it and by <c>code</c>, never by <c>title</c> or <c>detail</c>. A problem that only restates an HTTP status keeps the
/// framework's link to RFC 9110.
/// </summary>
[ValueObject]
public static class ProblemTypes
{
    public const string NotFound = "not-found";
    public const string Conflict = "conflict";

    /// <summary>Someone else changed the resource first. Repeating the request is safe.</summary>
    public const string ConcurrentChange = "concurrent-change";

    public const string ServiceUnavailable = "service-unavailable";

    /// <summary>The request may or may not have taken effect. Check before repeating it.</summary>
    public const string OutcomeUnknown = "outcome-unknown";
    public const string Validation = "validation";

    /// <summary>An <see cref="OperationRefusedError"/>: its <c>code</c> says why the operation is not allowed now.</summary>
    public const string OperationRefused = "operation-refused";

    /// <summary>
    /// A <see cref="CorruptedDataError"/> or an <see cref="ImpossibleStateError"/>: the fault is not in the request, and
    /// repeating it does not help.
    /// </summary>
    public const string InconsistentData = "inconsistent-data";
}
