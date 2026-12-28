using Microsoft.AspNetCore.Diagnostics;
using Microsoft.AspNetCore.Http;
using NoesisVision.Annotations.Logical;
using NoesisVision.TechToolkit.Application;

namespace NoesisVision.TechToolkit.Errors;

[InAdapter]
internal sealed class NotFoundExceptionHandler(IProblemDetailsService problems) : IExceptionHandler
{
    public async ValueTask<bool> TryHandleAsync(
        HttpContext httpContext, Exception exception, CancellationToken cancellationToken)
    {
        if (exception is not NotFoundException notFound)
            return false;

        await problems.WriteProblem(httpContext, exception, Problems.NotFound(notFound.Message));
        return true;
    }
}
