using Microsoft.AspNetCore.Diagnostics;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.Logging;
using NoesisVision.Annotations.Logical;
using NoesisVision.TechToolkit.Application;

namespace NoesisVision.TechToolkit.Errors;

[InAdapter]
internal sealed partial class NotFoundExceptionHandler(
    IProblemDetailsService problems,
    ILogger<NotFoundExceptionHandler> logger) : IExceptionHandler
{
    public async ValueTask<bool> TryHandleAsync(
        HttpContext httpContext, Exception exception, CancellationToken cancellationToken)
    {
        if (exception is not NotFoundException notFound)
            return false;

        LogMissingResource(logger, LoggedText.Of(notFound.Message));
        await problems.WriteProblem(httpContext, exception, Problems.NotFound());
        return true;
    }

    [LoggerMessage(LogLevel.Information, "A request names a resource that does not exist: {Reason}")]
    private static partial void LogMissingResource(ILogger logger, string reason);
}
