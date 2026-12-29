using Microsoft.AspNetCore.Diagnostics;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Logging;
using NoesisVision.Annotations.Logical;
using NoesisVision.TechToolkit.Errors;

namespace NoesisVision.TechToolkit.Persistence.Errors;

[InAdapter]
internal sealed partial class ConcurrentChangeExceptionHandler(
    IProblemDetailsService problems,
    ILogger<ConcurrentChangeExceptionHandler> logger) : IExceptionHandler
{
    public async ValueTask<bool> TryHandleAsync(
        HttpContext httpContext, Exception exception, CancellationToken cancellationToken)
    {
        if (exception is not ConcurrentChangeException concurrentChange)
            return false;

        LogConcurrentChange(logger, LoggedText.Of(concurrentChange.Message));
        await problems.WriteProblem(httpContext, exception, new ProblemDetails
        {
            Type = ProblemTypes.ConcurrentChange,
            Title = "Concurrent change",
            Status = StatusCodes.Status409Conflict,
            Detail = "Someone else changed the resource first. Nothing was changed; repeat the request."
        });
        return true;
    }

    [LoggerMessage(LogLevel.Information, "A request lost against a concurrent one: {Reason}")]
    private static partial void LogConcurrentChange(ILogger logger, string reason);
}
