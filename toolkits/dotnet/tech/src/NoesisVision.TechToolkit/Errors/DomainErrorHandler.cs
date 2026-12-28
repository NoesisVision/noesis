using Microsoft.AspNetCore.Diagnostics;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Logging;
using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Errors;

[InAdapter]
internal sealed partial class DomainErrorHandler(IProblemDetailsService problems, ILogger<DomainErrorHandler> logger)
    : IExceptionHandler
{
    public async ValueTask<bool> TryHandleAsync(
        HttpContext httpContext, Exception exception, CancellationToken cancellationToken)
    {
        switch (exception)
        {
            case FixableDomainError fixable:
                LogFixable(logger, fixable.Code, LoggedText.Of(fixable.Message));
                await problems.WriteProblem(httpContext, exception,
                    ProblemOf(fixable, ProblemTypes.BusinessRule, "Business rule violated"));
                return true;

            case UnfixableDomainError unfixable:
                LogUnfixable(logger, unfixable, unfixable.Code, LoggedText.Of(unfixable.Message));
                await problems.WriteProblem(httpContext, exception,
                    ProblemOf(unfixable, ProblemTypes.UnfixableDomainError, "Request cannot be processed"));
                return true;

            default:
                return false;
        }
    }

    private static ProblemDetails ProblemOf(DomainError error, string type, string title) => new()
    {
        Type = type,
        Title = title,
        Status = StatusCodes.Status422UnprocessableEntity,
        Extensions = { [ProblemExtensions.Code] = error.Code }
    };

    [LoggerMessage(LogLevel.Information, "The domain refused a request with the code {Code}: {Reason}")]
    private static partial void LogFixable(ILogger logger, string code, string reason);

    [LoggerMessage(LogLevel.Warning, "The domain refused a request that the client cannot fix, with the code {Code}: {Reason}")]
    private static partial void LogUnfixable(ILogger logger, Exception exception, string code, string reason);
}
