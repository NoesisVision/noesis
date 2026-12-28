using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using NoesisVision.Annotations.Logical;
using NoesisVision.TechToolkit.Application;

namespace NoesisVision.TechToolkit.Errors;

/// <summary>Problems that look the same wherever they come from.</summary>
[TechnicalService]
public static class Problems
{
    /// <summary>
    /// A resource that does not exist, for an endpoint that answers with a result of its own. A use case or a command
    /// handler throws <see cref="NotFoundException"/> instead.
    /// </summary>
    public static ProblemDetails NotFound(string resource, object id) => NotFound($"{resource} '{id}' was not found.");

    /// <summary>A resource that does not exist, described by <paramref name="detail"/>.</summary>
    public static ProblemDetails NotFound(string detail) => new()
    {
        Type = ProblemTypes.NotFound,
        Title = "Resource not found",
        Status = StatusCodes.Status404NotFound,
        Detail = detail
    };

    /// <summary>A failure that passes by itself. Send a <c>Retry-After</c> header with it.</summary>
    public static ProblemDetails ServiceUnavailable(string detail) => new()
    {
        Type = ProblemTypes.ServiceUnavailable,
        Title = "Service temporarily unavailable",
        Status = StatusCodes.Status503ServiceUnavailable,
        Detail = detail
    };
}
