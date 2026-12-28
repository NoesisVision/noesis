using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Validation;

/// <summary>
/// The codes that the toolkit gives in the <c>errors</c> of a refused input. Others are the <see cref="DomainError.Code"/>
/// of a value object that refuses its value, and the codes of validation rules.
/// </summary>
[ValueObject]
public static class InputErrorCodes
{
    /// <summary>The value is left out, or a validation rule finds it null or empty.</summary>
    public const string Required = "required";

    /// <summary>The value is not of the type that the API expects, such as text or <c>null</c> for a number.</summary>
    public const string Unreadable = "unreadable";

    /// <summary>The input has no member of this name.</summary>
    public const string Unknown = "unknown";

    /// <summary>The member is sent more than once.</summary>
    public const string Duplicate = "duplicate";

    /// <summary>A validation rule of the application's own, written without <c>WithErrorCode</c>, refuses the value.</summary>
    public const string Invalid = "invalid";

    /// <summary>The text has characters that <see cref="Rules.NoControlCharacters{T}"/> refuses.</summary>
    public const string ControlCharacters = "control-characters";

    /// <summary>The list has more items than <see cref="Rules.MaximumCount{T, TItem}"/> allows.</summary>
    public const string MaximumCount = "maximum-count";
}
