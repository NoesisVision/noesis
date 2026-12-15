using NoesisVision.Annotations.Logical;
using System.Net;

namespace NoesisVision.BddToolkit;

/// <summary>
/// A request of the API level that failed other than with a refusal the driver knows: an error of
/// the application, a route that does not exist, or a refusal whose code no
/// <see cref="ApiDriver.Refusal"/> names.
/// </summary>
[ValueObject]
public sealed class ApiRequestFailed(string behavior, HttpStatusCode statusCode, string? code, string? detail)
    : LevelFailed(behavior, DriverLevel.Api, MessageOf(behavior, statusCode, code, detail))
{
    public HttpStatusCode StatusCode { get; } = statusCode;

    /// <summary>The <c>code</c> of the problem details of the response, if any.</summary>
    public string? Code { get; } = code;

    /// <summary>The <c>detail</c> of the problem details of the response, else their <c>title</c>, or what is wrong with the response.</summary>
    public string? Detail { get; } = detail;

    private static string MessageOf(string behavior, HttpStatusCode statusCode, string? code, string? detail)
    {
        var message = $"\"{behavior}\" failed at the API level with {(int)statusCode} {statusCode}"
                      + (code is null ? "" : $" and the code {code}, which the driver maps to no refusal")
                      + (detail is null ? "" : $": {detail}");
        return message.EndsWith('.') ? message : message + ".";
    }
}
