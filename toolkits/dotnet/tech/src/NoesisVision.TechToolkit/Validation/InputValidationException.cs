using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Validation;

/// <summary>
/// The input of a use case or a command handler was refused before it ran. <see cref="Errors"/> maps the path of a
/// property as written in C#, e.g. <c>Lines[1].Sku</c>, to the codes of its errors, such as those of
/// <see cref="InputErrorCodes"/>. The message is for the log.
/// </summary>
[ValueObject]
public sealed class InputValidationException(
    IReadOnlyDictionary<string, string[]> errors,
    string message = "Input validation failed.") : Exception(message)
{
    public IReadOnlyDictionary<string, string[]> Errors { get; } = errors;
}
