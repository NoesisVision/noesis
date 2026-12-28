using System.Collections.Immutable;
using FluentValidation;
using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Validation;

/// <summary>Rules that FluentValidation lacks.</summary>
[TechnicalService]
public static class Rules
{
    /// <summary>
    /// Refuses text with control characters, such as tabs, line breaks and U+0000. PostgreSQL does not store U+0000 in
    /// <c>text</c>, so without this rule the client's mistake becomes a server error.
    /// </summary>
    public static IRuleBuilderOptions<T, string?> NoControlCharacters<T>(this IRuleBuilder<T, string?> rule) =>
        rule.Must(text => text is null || !HasControlCharacters(text))
            .WithMessage("'{PropertyName}' must not contain control characters.")
            .WithErrorCode(InputErrorCodes.ControlCharacters);

    /// <summary>
    /// Refuses a list with more items than <paramref name="maximum"/>. To leave the items of a refused list unchecked,
    /// put their rules in <c>DependentRules</c> of this one.
    /// </summary>
    public static IRuleBuilderOptions<T, ImmutableArray<TItem>> MaximumCount<T, TItem>(
        this IRuleBuilder<T, ImmutableArray<TItem>> rule,
        int maximum) =>
        rule.Must(items => items.IsDefault || items.Length <= maximum)
            .WithMessage($"'{{PropertyName}}' must not have more than {maximum} items.")
            .WithErrorCode(InputErrorCodes.MaximumCount);

    private static bool HasControlCharacters(ReadOnlySpan<char> text) =>
        text.ContainsAnyInRange('\u0000', '\u001F') || text.ContainsAnyInRange('\u007F', '\u009F');
}
