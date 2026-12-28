using Microsoft.AspNetCore.Diagnostics;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Errors;

[InAdapter]
internal sealed class DomainErrorHandler(IProblemDetailsService problems) : IExceptionHandler
{
    public async ValueTask<bool> TryHandleAsync(
        HttpContext httpContext, Exception exception, CancellationToken cancellationToken)
    {
        if (exception is not DomainError refusal)
            return false;

        await problems.WriteProblem(httpContext, exception, new ProblemDetails
        {
            Type = ProblemTypes.BusinessRule,
            Title = "Business rule violated",
            Status = StatusCodes.Status422UnprocessableEntity,
            Detail = refusal.Message,
            Extensions = { [ProblemExtensions.Code] = refusal.Code }
        });
        return true;
    }
}
