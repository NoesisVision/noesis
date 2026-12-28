using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Errors;

/// <summary>
/// Names of the extension members that a problem may carry. A validation problem adds the framework's <c>errors</c>.
/// </summary>
[ValueObject]
public static class ProblemExtensions
{
    public const string TraceId = "traceId";
    public const string RequestId = "requestId";

    /// <summary>The business rule that refused the request: <see cref="DomainError.Code"/>.</summary>
    public const string Code = "code";

    /// <summary>Type, message and stack trace of the exception. Written in Development only.</summary>
    public const string Exception = "exception";
}
