using System.Text.Json;
using System.Text.RegularExpressions;
using Microsoft.AspNetCore.Diagnostics;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Errors;

[InAdapter]
internal sealed partial class BadRequestExceptionHandler(IProblemDetailsService problems) : IExceptionHandler
{
    private const string Unreadable = "The value cannot be read.";
    private const string Missing = "A value is required.";

    public async ValueTask<bool> TryHandleAsync(
        HttpContext httpContext, Exception exception, CancellationToken cancellationToken)
    {
        if (exception is not BadHttpRequestException badRequest)
            return false;

        var errors = ErrorsOf(badRequest).ToDictionary(error => error.Member, error => new[] { error.Message });
        await problems.WriteProblem(httpContext, exception, errors.Count > 0
            ? new HttpValidationProblemDetails(errors) { Status = badRequest.StatusCode }
            : new ProblemDetails { Status = badRequest.StatusCode });
        return true;
    }

    private static IEnumerable<(string Member, string Message)> ErrorsOf(BadHttpRequestException badRequest)
    {
        if (badRequest.InnerException is JsonException json)
            return ErrorsOf(json);

        var binding = ParameterBinding().Match(badRequest.Message);
        if (!binding.Success)
            return [];

        var member = binding.Groups["source"].Value == "body" ? "" : binding.Groups["name"].Value;
        return [(member, binding.Groups["missing"].Success ? Missing : Unreadable)];
    }

    private static IEnumerable<(string Member, string Message)> ErrorsOf(JsonException json)
    {
        var at = MemberAt(json.Path);
        var missing = MissingMembers().Match(json.Message);
        return missing.Success
            ? missing.Groups["member"].Captures.Select(member => (Within(at, member.Value), Missing))
            : [(at, MessageOf(json))];
    }

    private static string MemberAt(string? path) => path is null or "$" ? "" : path.TrimStart('$').TrimStart('.');

    private static string Within(string path, string member) => path.Length == 0 ? member : $"{path}.{member}";

    private static string MessageOf(JsonException json) => json.InnerException is DomainError refusal ? refusal.Message : Unreadable;

    [GeneratedRegex("""^(?:Failed to bind|(?<missing>Required)) parameter ".+ (?<name>[^ "]+)" (?:from ".*"|was not provided from (?<source>.+))\.$""",
        RegexOptions.Singleline)]
    private static partial Regex ParameterBinding();

    [GeneratedRegex("""^JSON deserialization for type '[^']+' was missing required properties including: (?:'(?<member>[^']+)'(?:, )?)+\.""")]
    private static partial Regex MissingMembers();
}
