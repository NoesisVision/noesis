using System.Globalization;
using Microsoft.AspNetCore.Diagnostics;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Logging;
using Npgsql;
using NoesisVision.Annotations.Logical;
using NoesisVision.TechToolkit.Errors;

namespace NoesisVision.TechToolkit.Persistence.Errors;

[InAdapter]
internal sealed partial class PostgresExceptionHandler(
    IProblemDetailsService problems,
    ILogger<PostgresExceptionHandler> logger) : IExceptionHandler
{
    private const int RetryAfterSeconds = 5;

    public async ValueTask<bool> TryHandleAsync(
        HttpContext httpContext, Exception exception, CancellationToken cancellationToken)
    {
        switch (exception)
        {
            case PostgresException { SqlState: PostgresErrorCodes.UniqueViolation } violation:
                LogConflict(logger, violation.ConstraintName);
                await problems.WriteProblem(httpContext, exception, new ProblemDetails
                {
                    Type = ProblemTypes.Conflict,
                    Title = "Conflict",
                    Status = StatusCodes.Status409Conflict,
                    Detail = "The resource already exists."
                });
                return true;

            case CommitOutcomeUnknownException:
                await problems.WriteProblem(httpContext, exception, new ProblemDetails
                {
                    Type = ProblemTypes.OutcomeUnknown,
                    Title = "Outcome unknown",
                    Status = StatusCodes.Status503ServiceUnavailable,
                    Detail = "The request may or may not have taken effect. Check it before you repeat the request."
                });
                return true;

            case NpgsqlException { IsTransient: true }:
                httpContext.Response.Headers.RetryAfter = RetryAfterSeconds.ToString(CultureInfo.InvariantCulture);
                await problems.WriteProblem(httpContext, exception,
                    Problems.ServiceUnavailable("The request could not be completed right now. Retry it later."));
                return true;

            default:
                return false;
        }
    }

    [LoggerMessage(LogLevel.Information, "A request conflicts with a row that exists, by the constraint {Constraint}.")]
    private static partial void LogConflict(ILogger logger, string? constraint);
}
