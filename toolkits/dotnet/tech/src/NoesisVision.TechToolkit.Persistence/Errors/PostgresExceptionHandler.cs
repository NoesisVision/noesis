using Microsoft.AspNetCore.Diagnostics;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Logging;
using Npgsql;
using NoesisVision.Annotations.Logical;
using NoesisVision.TechToolkit.Errors;

namespace NoesisVision.TechToolkit.Persistence.Errors;

[InAdapter]
internal sealed class PostgresExceptionHandler(
    IProblemDetailsService problems,
    ILogger<PostgresExceptionHandler> logger) : IExceptionHandler
{
    public async ValueTask<bool> TryHandleAsync(
        HttpContext httpContext, Exception exception, CancellationToken cancellationToken)
    {
        if (exception is not PostgresException { SqlState: PostgresErrorCodes.UniqueViolation } violation)
            return false;

        logger.LogFailedRequest(
            LogLevel.Information, ProblemTypes.Conflict, $"A row exists already, by the constraint {violation.ConstraintName}.");
        await problems.WriteProblem(httpContext, exception, new ProblemDetails
        {
            Type = ProblemTypes.Conflict,
            Title = "Conflict",
            Status = StatusCodes.Status409Conflict,
            Detail = "The resource already exists."
        });
        return true;
    }
}
