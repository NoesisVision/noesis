using Microsoft.Extensions.Logging;
using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Errors;

[TechnicalService]
public static partial class FailedRequestLogging
{
    extension(ILogger logger)
    {
        /// <summary>
        /// Logs a failed request with its kind as <c>Kind</c>, so that alerts can tell failures apart. The reason can
        /// quote the client: it is logged as <see cref="LoggedText.Of"/> gives it.
        /// </summary>
        /// <param name="level">Error when someone on the side of the application has to act.</param>
        /// <param name="kind">What failed, e.g. <c>corrupted-data</c>. Where the client may know it, one of <see cref="ProblemTypes"/>.</param>
        /// <param name="reason">Why, for the people who read the log.</param>
        /// <param name="exception">Give it when its stack trace helps.</param>
        public void LogFailedRequest(LogLevel level, string kind, string reason, Exception? exception = null) =>
            LogFailure(logger, level, exception, kind, LoggedText.Of(reason));

        /// <summary>Logs a refusal of the domain, with its code as <c>Code</c>.</summary>
        internal void LogRefusedRequest(string kind, DomainError refusal) =>
            LogRefusal(logger, kind, refusal.Code, LoggedText.Of(refusal.Message));
    }

    [LoggerMessage("A request failed ({Kind}): {Reason}")]
    private static partial void LogFailure(ILogger logger, LogLevel level, Exception? exception, string kind, string reason);

    [LoggerMessage(LogLevel.Information, "A request failed ({Kind}, {Code}): {Reason}")]
    private static partial void LogRefusal(ILogger logger, string kind, string code, string reason);
}
