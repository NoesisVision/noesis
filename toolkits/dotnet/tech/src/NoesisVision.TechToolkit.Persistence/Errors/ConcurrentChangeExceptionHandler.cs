using Microsoft.AspNetCore.Diagnostics;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using NoesisVision.Annotations.Logical;
using NoesisVision.TechToolkit.Errors;

namespace NoesisVision.TechToolkit.Persistence.Errors;

[InAdapter]
internal sealed class ConcurrentChangeExceptionHandler(IProblemDetailsService problems) : IExceptionHandler
{
    public async ValueTask<bool> TryHandleAsync(
        HttpContext httpContext, Exception exception, CancellationToken cancellationToken)
    {
        if (exception is not ConcurrentChangeException concurrentChange)
            return false;

        await problems.WriteProblem(httpContext, exception, new ProblemDetails
        {
            Type = ProblemTypes.ConcurrentChange,
            Title = "Concurrent change",
            Status = StatusCodes.Status409Conflict,
            Detail = $"{concurrentChange.Message} Nothing was changed; repeat the request."
        });
        return true;
    }
}
