using System.Text.Json;
using System.Text.RegularExpressions;
using Microsoft.AspNetCore.Diagnostics;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Http.Metadata;
using NoesisVision.Annotations.Logical;
using NoesisVision.TechToolkit.Validation;

namespace NoesisVision.TechToolkit.Errors;

/// <summary>What the messages of ASP.NET Core and System.Text.Json say about an input that cannot be read.</summary>
[TechnicalService]
internal static partial class UnreadableInput
{
    public static Dictionary<string, string[]> ErrorsOf(BadHttpRequestException badRequest, HttpContext http) =>
        MembersOf(badRequest, http).ToDictionary(error => error.Member, error => new[] { error.Code });

    /// <summary>The name in the attribute of the parameter, e.g. <c>X-Page</c>, or its own as in JSON, like the name of a member that a validator refuses.</summary>
    private static string NameSentFor(string parameter, HttpContext http)
    {
        var sources = http.Features.Get<IExceptionHandlerFeature>()?.Endpoint?.Metadata.GetOrderedMetadata<IParameterBindingMetadata>()
            .FirstOrDefault(bound => bound.Name == parameter)?.ParameterInfo.GetCustomAttributes(true) ?? [];
        return sources.Select(source => source switch
        {
            IFromHeaderMetadata header => header.Name,
            IFromQueryMetadata query => query.Name,
            IFromRouteMetadata route => route.Name,
            IFromFormMetadata form => form.Name,
            _ => null
        }).FirstOrDefault(name => name is not null) ?? MemberNames.InJson(parameter, http);
    }

    private static IEnumerable<(string Member, string Code)> MembersOf(BadHttpRequestException badRequest, HttpContext http)
    {
        if (badRequest.InnerException is JsonException json)
            return MembersOf(json);

        var binding = ParameterBinding().Match(badRequest.Message);
        if (!binding.Success)
            return [];

        var member = binding.Groups["source"].Value == "body" ? "" : NameSentFor(binding.Groups["name"].Value, http);
        return [(member, binding.Groups["missing"].Success ? InputErrorCodes.Required : InputErrorCodes.Unreadable)];
    }

    private static IEnumerable<(string Member, string Code)> MembersOf(JsonException json)
    {
        var at = MemberAt(json.Path);
        var missing = MissingMembers().Match(json.Message);
        return missing.Success
            ? missing.Groups["member"].Captures.Select(member => (Within(at, member.Value), InputErrorCodes.Required))
            : [(at, CodeOf(json))];
    }

    private static string CodeOf(JsonException json) =>
        json.InnerException is InvalidValueError invalid ? invalid.Code
        : UnknownMember().IsMatch(json.Message) ? InputErrorCodes.Unknown
        : DuplicateMember().IsMatch(json.Message) ? InputErrorCodes.Duplicate
        : InputErrorCodes.Unreadable;

    private static string MemberAt(string? path) => path is null or "$" ? "" : path.TrimStart('$').TrimStart('.');

    private static string Within(string path, string member) => path.Length == 0 ? member : $"{path}.{member}";

    /// <summary>The reason for the log: the members and their codes, because the messages of .NET quote the values.</summary>
    public static string ReasonOf(BadHttpRequestException badRequest, IReadOnlyDictionary<string, string[]> errors) =>
        errors.Count == 0 ? badRequest.Message
        : badRequest.InnerException is JsonException { InnerException: InvalidValueError invalid } ? $"{Inputs.InOneLine(errors)}. {invalid.Message}"
        : Inputs.InOneLine(errors);

    [GeneratedRegex("""^(?:Failed to bind|(?<missing>Required)) parameter "[^"]+ (?<name>[^ "]+)" (?:from ".*"|was not provided from (?<source>.+))\.$""",
        RegexOptions.Singleline)]
    private static partial Regex ParameterBinding();

    [GeneratedRegex("""^JSON deserialization for type '[^']+' was missing required properties including: (?:'(?<member>[^']+)'[^']*)+$""")]
    private static partial Regex MissingMembers();

    [GeneratedRegex(@"^The JSON property '.*' could not be mapped to any \.NET member", RegexOptions.Singleline)]
    private static partial Regex UnknownMember();

    [GeneratedRegex("^Duplicate propert(?:y|ies) ")]
    private static partial Regex DuplicateMember();
}
