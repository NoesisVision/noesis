using System.Globalization;
using Microsoft.AspNetCore.Diagnostics;
using Microsoft.AspNetCore.Http;
using NoesisVision.Annotations.Logical;
using NoesisVision.TechToolkit.Cancellation;

namespace NoesisVision.TechToolkit.Errors;

[InAdapter]
internal sealed class ShutdownExceptionHandler(IProblemDetailsService problems, ShutdownCancellation shutdown)
    : IExceptionHandler
{
    private const int RetryAfterSeconds = 1;

    public async ValueTask<bool> TryHandleAsync(
        HttpContext httpContext, Exception exception, CancellationToken cancellationToken)
    {
        if (!IsCancelledByShutdown(httpContext, exception))
            return false;

        httpContext.Response.Headers.RetryAfter = RetryAfterSeconds.ToString(CultureInfo.InvariantCulture);
        await problems.WriteProblem(httpContext, exception,
            Problems.ServiceUnavailable("The service is shutting down. Retry the request."));
        return true;
    }

    private bool IsCancelledByShutdown(HttpContext httpContext, Exception exception) =>
        exception is OperationCanceledException
        && shutdown.Token.IsCancellationRequested
        && !httpContext.RequestAborted.IsCancellationRequested;
}
