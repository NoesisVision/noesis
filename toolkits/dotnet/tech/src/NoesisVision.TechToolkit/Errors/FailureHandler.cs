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
internal sealed partial class FailureHandler(
    IProblemDetailsService problems,
    ShutdownCancellation shutdown,
    ILogger<FailureHandler> logger) : IExceptionHandler
{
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
            case FixableDomainError error:
                LogRefusal(logger, error.Code, LoggedText.Of(error.Message));
                return Refusal(error, ProblemTypes.BusinessRule, "Business rule violated");

            case UnfixableDomainError error:
                LogUnfixable(logger, error, error.Code, LoggedText.Of(error.Message));
                return Refusal(error, ProblemTypes.UnfixableDomainError, "Request cannot be processed");

            case NotFoundException missing:
                LogMissingResource(logger, LoggedText.Of(missing.Message));
                return Problems.NotFound();

            case InputValidationException refused:
                LogRefusedInput(logger, LoggedText.Of(refused.Message));
                return new HttpValidationProblemDetails(refused.Errors.ToDictionary()) { Status = StatusCodes.Status400BadRequest };

            case BadHttpRequestException unreadable:
                var errors = UnreadableInput.ErrorsOf(unreadable, http);
                LogUnreadableRequest(logger, LoggedText.Of(UnreadableInput.ReasonOf(unreadable, errors)));
                return errors.Count > 0
                    ? new HttpValidationProblemDetails(errors) { Status = unreadable.StatusCode }
                    : new ProblemDetails { Status = unreadable.StatusCode };

            case OperationCanceledException when shutdown.Token.IsCancellationRequested && !http.RequestAborted.IsCancellationRequested:
                http.Response.Headers.RetryAfter = "1";
                return Problems.ServiceUnavailable("The service is shutting down. Retry the request.");

            default:
                return null;
        }
    }

    private static ProblemDetails Refusal(DomainError error, string type, string title) => new()
    {
        Type = type,
        Title = title,
        Status = StatusCodes.Status422UnprocessableEntity,
        Extensions = { [ProblemExtensions.Code] = error.Code }
    };

    [LoggerMessage(LogLevel.Information, "The domain refused a request with the code {Code}: {Reason}")]
    private static partial void LogRefusal(ILogger logger, string code, string reason);

    [LoggerMessage(LogLevel.Warning, "The domain refused a request that the client cannot fix, with the code {Code}: {Reason}")]
    private static partial void LogUnfixable(ILogger logger, Exception exception, string code, string reason);

    [LoggerMessage(LogLevel.Information, "A request names a resource that does not exist: {Reason}")]
    private static partial void LogMissingResource(ILogger logger, string reason);

    [LoggerMessage(LogLevel.Information, "The input of a request was refused: {Reason}")]
    private static partial void LogRefusedInput(ILogger logger, string reason);

    [LoggerMessage(LogLevel.Information, "A request cannot be read: {Reason}")]
    private static partial void LogUnreadableRequest(ILogger logger, string reason);
}
