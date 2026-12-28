using FluentValidation;
using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Validation;

[TechnicalService]
internal static class Inputs
{
    public static void ValidateOrThrow<TInput>(IEnumerable<IValidator<TInput>> validators, TInput input)
    {
        var failures = validators.SelectMany(validator => validator.Validate(input).Errors).ToArray();
        if (failures.Length > 0)
            throw new InputValidationException(failures
                .GroupBy(failure => failure.PropertyName, failure => failure.ErrorMessage)
                .ToDictionary(member => member.Key, member => member.ToArray()));
    }
}
