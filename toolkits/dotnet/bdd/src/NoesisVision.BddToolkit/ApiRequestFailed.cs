using NoesisVision.Annotations.Logical;
using System.Net;

namespace NoesisVision.BddToolkit;

/// <summary>
/// A request of the API level that failed other than with a refusal the driver knows: an error of
/// the application, a route that does not exist, a refusal whose code no
/// <see cref="ApiDriver.Refusal"/> names, or a refused input without <see cref="ApiDriver.InvalidInput"/>.
/// </summary>
[ValueObject]
public sealed class ApiRequestFailed(
    string behavior, HttpStatusCode statusCode, string? code, string? detail, IReadOnlyDictionary<string, string[]>? errors = null,
    string? applicationError = null, string? applicationStackTrace = null)
    : LevelFailed(behavior, DriverLevel.Api, MessageOf(behavior, statusCode, code, applicationError ?? detail, errors))
{
    public HttpStatusCode StatusCode { get; } = statusCode;

    /// <summary>The <c>code</c> of the problem details of the response, if any.</summary>
    public string? Code { get; } = code;

    /// <summary>The <c>detail</c> of the problem details of the response, else their <c>title</c>, or what is wrong with the response.</summary>
    public string? Detail { get; } = detail;

    /// <summary>The <c>errors</c> of a validation problem, the codes by member, if any.</summary>
    public IReadOnlyDictionary<string, string[]>? Errors { get; } = errors;

    /// <summary>
    /// The type and the message of the exception that the application threw, if its problem details have an
    /// <c>exception</c>. <c>AddErrorHandling</c> of the tech toolkit writes it in Development only.
    /// </summary>
    public string? ApplicationError { get; } = applicationError;

    /// <summary>The stack trace of the exception of the application, if any, and then that of the driver.</summary>
    public override string? StackTrace => applicationStackTrace is null
        ? base.StackTrace
        : $"{applicationStackTrace}\n--- End of stack trace from the application ---\n{base.StackTrace}";

    private static string MessageOf(
        string behavior, HttpStatusCode statusCode, string? code, string? detail, IReadOnlyDictionary<string, string[]>? errors)
    {
        var message = $"\"{behavior}\" failed at the API level with {(int)statusCode} {statusCode}"
                      + (code is null ? "" : $" and the code {code}, which the driver maps to no refusal")
                      + (detail is null ? "" : $": {detail}");
        message = message.EndsWith('.') ? message : message + ".";
        return errors is null or { Count: 0 }
            ? message
            : message + " " + string.Join("; ", errors.Select(error => $"{error.Key}: {string.Join(", ", error.Value)}")) + ".";
    }
}
