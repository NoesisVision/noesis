using System.Text.Json;
using System.Text.RegularExpressions;
using Microsoft.AspNetCore.Diagnostics;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Logging;
using NoesisVision.Annotations.Logical;
using NoesisVision.TechToolkit.Validation;

namespace NoesisVision.TechToolkit.Errors;

[InAdapter]
internal sealed partial class BadRequestExceptionHandler(
    IProblemDetailsService problems,
    ILogger<BadRequestExceptionHandler> logger) : IExceptionHandler
{
    public async ValueTask<bool> TryHandleAsync(
        HttpContext httpContext, Exception exception, CancellationToken cancellationToken)
    {
        if (exception is not BadHttpRequestException badRequest)
            return false;

        LogUnreadableRequest(logger, LoggedText.Of(ReasonOf(badRequest)));
        var errors = ErrorsOf(badRequest).ToDictionary(error => error.Member, error => new[] { error.Code });
        await problems.WriteProblem(httpContext, exception, errors.Count > 0
            ? new HttpValidationProblemDetails(errors) { Status = badRequest.StatusCode }
            : new ProblemDetails { Status = badRequest.StatusCode });
        return true;
    }

    private static IEnumerable<(string Member, string Code)> ErrorsOf(BadHttpRequestException badRequest)
    {
        if (badRequest.InnerException is JsonException json)
            return ErrorsOf(json);

        var binding = ParameterBinding().Match(badRequest.Message);
        if (!binding.Success)
            return [];

        var member = binding.Groups["source"].Value == "body" ? "" : binding.Groups["name"].Value;
        return [(member, binding.Groups["missing"].Success ? InputErrorCodes.Required : InputErrorCodes.Unreadable)];
    }

    private static IEnumerable<(string Member, string Code)> ErrorsOf(JsonException json)
    {
        var at = MemberAt(json.Path);
        var missing = MissingMembers().Match(json.Message);
        return missing.Success
            ? missing.Groups["member"].Captures.Select(member => (Within(at, member.Value), InputErrorCodes.Required))
            : [(at, CodeOf(json))];
    }

    private static string CodeOf(JsonException json) =>
        json.InnerException is DomainError refusal ? refusal.Code
        : UnknownMember().IsMatch(json.Message) ? InputErrorCodes.Unknown
        : DuplicateMember().IsMatch(json.Message) ? InputErrorCodes.Duplicate
        : InputErrorCodes.Unreadable;

    private static string MemberAt(string? path) => path is null or "$" ? "" : path.TrimStart('$').TrimStart('.');

    private static string Within(string path, string member) => path.Length == 0 ? member : $"{path}.{member}";

    private static string ReasonOf(BadHttpRequestException badRequest) =>
        badRequest.InnerException is JsonException json ? $"{MemberAt(json.Path)}: {json.Message}" : badRequest.Message;

    [LoggerMessage(LogLevel.Information, "A request cannot be read: {Reason}")]
    private static partial void LogUnreadableRequest(ILogger logger, string reason);

    [GeneratedRegex("""^(?:Failed to bind|(?<missing>Required)) parameter ".+ (?<name>[^ "]+)" (?:from ".*"|was not provided from (?<source>.+))\.$""",
        RegexOptions.Singleline)]
    private static partial Regex ParameterBinding();

    [GeneratedRegex("""^JSON deserialization for type '[^']+' was missing required properties including: (?:'(?<member>[^']+)'[^']*)+$""")]
    private static partial Regex MissingMembers();

    [GeneratedRegex(@"^The JSON property '.*' could not be mapped to any \.NET member", RegexOptions.Singleline)]
    private static partial Regex UnknownMember();

    [GeneratedRegex("^Duplicate propert(?:y|ies) ")]
    private static partial Regex DuplicateMember();
}
