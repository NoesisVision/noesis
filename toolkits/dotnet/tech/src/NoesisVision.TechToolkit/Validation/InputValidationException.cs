using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Validation;

/// <summary>
/// The input of a use case or a command handler was refused before it ran. <see cref="Errors"/> maps the path of a
/// property as written in C#, e.g. <c>Lines[1].Sku</c>, to the codes of its errors, such as those of
/// <see cref="InputErrorCodes"/>. The message is for the log. Without one of its own, the exception lists the paths and
/// the codes, and no value of the input.
/// </summary>
[ValueObject]
public sealed class InputValidationException(
    IReadOnlyDictionary<string, string[]> errors,
    string? message = null) : Exception(message ?? $"Input validation failed. {Inputs.InOneLine(errors)}")
{
    public IReadOnlyDictionary<string, string[]> Errors { get; } = errors;
}
