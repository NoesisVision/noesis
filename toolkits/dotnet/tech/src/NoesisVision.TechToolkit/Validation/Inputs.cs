using System.Text.Json;
using FluentValidation;
using FluentValidation.Results;
using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Validation;

[TechnicalService]
internal static class Inputs
{
    private const string BuiltInRule = "Validator";

    public static void ValidateOrThrow<TInput>(IEnumerable<IValidator<TInput>> validators, TInput input)
    {
        var failures = validators.SelectMany(validator => validator.Validate(input).Errors).ToArray();
        if (failures.Length > 0)
            throw new InputValidationException(CodesByMember(failures), MessageOf(failures));
    }

    private static Dictionary<string, string[]> CodesByMember(IEnumerable<ValidationFailure> failures) => failures
        .GroupBy(failure => failure.PropertyName, CodeOf)
        .ToDictionary(member => member.Key, codes => codes.Distinct().ToArray());

    /// <summary>
    /// The code that the rule sets with <c>WithErrorCode</c>. Otherwise FluentValidation gives the name of the rule, e.g.
    /// <c>MaximumLengthValidator</c>, which becomes <c>maximum-length</c>.
    /// </summary>
    private static string CodeOf(ValidationFailure failure) => failure.ErrorCode switch
    {
        null or "" or "PredicateValidator" => InputErrorCodes.Invalid,
        "NotNullValidator" or "NotEmptyValidator" => InputErrorCodes.Required,
        var rule when rule.EndsWith(BuiltInRule, StringComparison.Ordinal) =>
            JsonNamingPolicy.KebabCaseLower.ConvertName(rule[..^BuiltInRule.Length]),
        var code => code
    };

    private static string MessageOf(IEnumerable<ValidationFailure> failures) =>
        "Input validation failed. " +
        string.Join(" ", failures.Select(failure => $"{failure.PropertyName}: {failure.ErrorMessage}"));
}
