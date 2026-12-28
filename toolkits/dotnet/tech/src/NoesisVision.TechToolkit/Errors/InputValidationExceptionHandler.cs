using Microsoft.AspNetCore.Diagnostics;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.Logging;
using NoesisVision.Annotations.Logical;
using NoesisVision.TechToolkit.Validation;

namespace NoesisVision.TechToolkit.Errors;

[InAdapter]
internal sealed partial class InputValidationExceptionHandler(
    IProblemDetailsService problems,
    ILogger<InputValidationExceptionHandler> logger) : IExceptionHandler
{
    public async ValueTask<bool> TryHandleAsync(
        HttpContext httpContext, Exception exception, CancellationToken cancellationToken)
    {
        if (exception is not InputValidationException validation)
            return false;

        LogRefusedInput(logger, LoggedText.Of(validation.Message));
        await problems.WriteProblem(httpContext, exception,
            new HttpValidationProblemDetails(validation.Errors.ToDictionary()) { Status = StatusCodes.Status400BadRequest });
        return true;
    }

    [LoggerMessage(LogLevel.Information, "The input of a request was refused: {Reason}")]
    private static partial void LogRefusedInput(ILogger logger, string reason);
}
