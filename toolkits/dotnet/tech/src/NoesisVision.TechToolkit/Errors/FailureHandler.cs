using Microsoft.AspNetCore.Diagnostics;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Logging;
using NoesisVision.Annotations.Logical;
using NoesisVision.TechToolkit.Application;
using NoesisVision.TechToolkit.Cancellation;
using NoesisVision.TechToolkit.Validation;

namespace NoesisVision.TechToolkit.Errors;

/// <summary>Answers each failure that the toolkit knows, and logs what the client must not see.</summary>
[InAdapter]
internal sealed class FailureHandler(
    IProblemDetailsService problems,
    ShutdownCancellation shutdown,
    ILogger<FailureHandler> logger) : IExceptionHandler
{
    private const string UnreadableRequest = "unreadable-request";
    private const string CorruptedData = "corrupted-data";
    private const string ImpossibleState = "impossible-state";
    private const string Design = "design-error";

    /// <summary>Whether this handler logs the server fault, so that the middleware must not log it again.</summary>
    public static bool Logs(Exception exception) => exception is CorruptedDataError or ImpossibleStateError or DesignError;

    public async ValueTask<bool> TryHandleAsync(HttpContext http, Exception exception, CancellationToken cancellationToken)
    {
        if (AnswerTo(exception, http) is not { } problem)
            return false;

        await problems.WriteProblem(http, exception, problem);
        return true;
    }

    private ProblemDetails? AnswerTo(Exception exception, HttpContext http)
    {
        switch (exception)
        {
            case OperationRefusedError refusal:
                logger.LogRefusedRequest(ProblemTypes.OperationRefused, refusal);
                return new ProblemDetails
                {
                    Type = ProblemTypes.OperationRefused,
                    Title = "Operation refused",
                    Status = StatusCodes.Status422UnprocessableEntity,
                    Extensions = { [ProblemExtensions.Code] = refusal.Code }
                };

            case InvalidValueError invalid:
                logger.LogRefusedRequest(ProblemTypes.Validation, invalid);
                return Invalid(new Dictionary<string, string[]> { [""] = [invalid.Code] });

            case CorruptedDataError or ImpossibleStateError:
                logger.LogFailedRequest(
                    LogLevel.Error, exception is CorruptedDataError ? CorruptedData : ImpossibleState, exception.Message, exception);
                return new ProblemDetails
                {
                    Type = ProblemTypes.InconsistentData,
                    Title = "Inconsistent data",
                    Status = StatusCodes.Status500InternalServerError
                };

            case DesignError mistake:
                logger.LogFailedRequest(LogLevel.Error, Design, mistake.Message, mistake);
                return new ProblemDetails { Status = StatusCodes.Status500InternalServerError };

            case NotFoundException missing:
                logger.LogFailedRequest(LogLevel.Information, ProblemTypes.NotFound, missing.Message);
                return Problems.NotFound();

            case InputValidationException refused:
                logger.LogFailedRequest(LogLevel.Information, ProblemTypes.Validation, refused.Message);
                return Invalid(refused.Errors.ToDictionary());

            case BadHttpRequestException unreadable:
                var errors = UnreadableInput.ErrorsOf(unreadable, http);
                logger.LogFailedRequest(LogLevel.Information, UnreadableRequest, UnreadableInput.ReasonOf(unreadable, errors));
                return errors.Count > 0
                    ? Invalid(errors, unreadable.StatusCode)
                    : new ProblemDetails { Status = unreadable.StatusCode };

            case OperationCanceledException when shutdown.Token.IsCancellationRequested && !http.RequestAborted.IsCancellationRequested:
                http.Response.Headers.RetryAfter = "1";
                return Problems.ServiceUnavailable("The service is shutting down. Retry the request.");

            default:
                return null;
        }
    }

    private static HttpValidationProblemDetails Invalid(
        Dictionary<string, string[]> errors, int status = StatusCodes.Status400BadRequest) => new(errors) { Status = status };
}
