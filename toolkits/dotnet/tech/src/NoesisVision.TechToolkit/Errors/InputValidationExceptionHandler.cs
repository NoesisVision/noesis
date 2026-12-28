using Microsoft.AspNetCore.Diagnostics;
using Microsoft.AspNetCore.Http;
using NoesisVision.Annotations.Logical;
using NoesisVision.TechToolkit.Validation;

namespace NoesisVision.TechToolkit.Errors;

[InAdapter]
internal sealed class InputValidationExceptionHandler(IProblemDetailsService problems) : IExceptionHandler
{
    public async ValueTask<bool> TryHandleAsync(
        HttpContext httpContext, Exception exception, CancellationToken cancellationToken)
    {
        if (exception is not InputValidationException validation)
            return false;

        await problems.WriteProblem(httpContext, exception,
            new HttpValidationProblemDetails(validation.Errors.ToDictionary()) { Status = StatusCodes.Status400BadRequest });
        return true;
    }
}
