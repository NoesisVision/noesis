using System;
using System.Globalization;
using System.Linq;
using System.Text;
using Microsoft.CodeAnalysis;
using Microsoft.CodeAnalysis.Operations;
using NoesisVision.Annotations.Logical;

namespace NoesisVision.BddToolkit.Shared.Specs;

/// <summary>
/// The text of a step: a constant, or an interpolated string whose holes are parameters of the
/// test method (<c>&lt;ordered&gt;</c>), constants (their value) or static members (their name as
/// lower-case words). Nothing else is read, so no run-time value is ever needed.
/// </summary>
[DomainService]
internal static class StepText
{
    /// <summary>The text, or null with the reason in <paramref name="problem"/>.</summary>
    public static string? Render(IOperation value, IMethodSymbol scenario, out string? problem)
    {
        problem = null;
        if (value.ConstantValue.HasValue) return value.ConstantValue.Value as string ?? "";
        if (Operations.Unwrap(value) is not IInterpolatedStringOperation interpolated)
        {
            problem = "The step text is neither a string literal nor an interpolated string, so the scenario is not read.";
            return null;
        }

        var text = new StringBuilder();
        foreach (var part in interpolated.Parts)
        {
            switch (part)
            {
                case IInterpolatedStringTextOperation literal:
                    text.Append(literal.Text.ConstantValue.Value as string);
                    break;
                case IInterpolationOperation hole when hole.Alignment is null && hole.FormatString is null
                                                     && Hole(hole.Expression, scenario) is { } rendered:
                    text.Append(rendered);
                    break;
                default:
                    problem = $"The hole {part.Syntax} of a step text is not a parameter of the test method, a constant or a static member, so the scenario is not read.";
                    return null;
            }
        }

        return text.ToString();
    }

    private static string? Hole(IOperation expression, IMethodSymbol scenario)
    {
        var value = Operations.Unwrap(expression);
        return value switch
        {
            IParameterReferenceOperation parameter when SymbolEqualityComparer.Default.Equals(parameter.Parameter.ContainingSymbol, scenario) =>
                "<" + parameter.Parameter.Name + ">",
            IFieldReferenceOperation { Field: { ContainingType.TypeKind: TypeKind.Enum } field } => Words(field.Name),
            not null when value.ConstantValue.HasValue => Constant(value.ConstantValue.Value),
            IFieldReferenceOperation { Field: { IsStatic: true } field } => Words(field.Name),
            IPropertyReferenceOperation { Property: { IsStatic: true } property } => Words(property.Name),
            _ => null,
        };
    }

    private static string Constant(object? value) => value switch
    {
        null => "null",
        bool flag => flag ? "true" : "false",
        IFormattable formattable => formattable.ToString(null, CultureInfo.InvariantCulture),
        _ => value.ToString() ?? "",
    };

    /// <summary>A name as lower-case words: the sentence of the identifier, its first word lower-cased unless it is a run of capitals.</summary>
    private static string Words(string name)
    {
        var sentence = Sentence.FromIdentifier(name);
        if (sentence.Length == 0) return name;
        var first = sentence.Split(' ')[0];
        return first.Length > 1 && !first.Any(char.IsLower)
            ? sentence
            : char.ToLowerInvariant(sentence[0]) + sentence.Substring(1);
    }
}
