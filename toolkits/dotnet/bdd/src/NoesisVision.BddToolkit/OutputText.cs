using System.Collections;
using System.Globalization;
using System.Reflection;
using System.Runtime.CompilerServices;
using System.Text;
using NoesisVision.Annotations.Logical;

namespace NoesisVision.BddToolkit;

/// <summary>
/// The output of a step as one line for the message of a failure. The <c>ToString</c> of a record shows a collection by
/// the name of its type; here it shows its items. Never throws, and cuts what is long, deep or circular.
/// </summary>
[TechnicalService]
internal sealed class OutputText
{
    private const int MaxLength = 2000;
    private const int MaxDepth = 10;
    private const int MaxItems = 10;
    private const string Cut = "…";

    private readonly StringBuilder _text = new();

    public static string Of(object? output)
    {
        var text = new OutputText();
        text.Write(output, depth: 0);

        return text._text.Length > MaxLength ? text._text.ToString(0, MaxLength) + Cut : text._text.ToString();
    }

    private void Write(object? value, int depth)
    {
        if (_text.Length > MaxLength)
            return;

        if (depth > MaxDepth)
        {
            _text.Append(Cut);
            return;
        }

        var start = _text.Length;
        try
        {
            WriteValue(value, depth);
        }
        catch (Exception error)
        {
            _text.Length = start;
            _text.Append(TypeNames.Display(value!.GetType())).Append(" that throws ").Append(error.GetType().Name);
        }
    }

    private void WriteValue(object? value, int depth)
    {
        switch (value)
        {
            case null:
                _text.Append("null");
                break;
            case string text:
                _text.Append('"').Append(OneLine(text)).Append('"');
                break;
            case IFormattable simple:
                _text.Append(OneLine(simple.ToString(null, CultureInfo.InvariantCulture)));
                break;
            case ITuple tuple:
                WriteItems('(', Enumerable.Range(0, tuple.Length).Select(index => tuple[index]), ')', depth);
                break;
            case IEnumerable items:
                WriteItems('[', items.Cast<object?>(), ']', depth);
                break;
            default:
                if (HasTextOfItsOwn(value.GetType()))
                    _text.Append(OneLine(value.ToString() ?? ""));
                else
                    WriteProperties(value, depth);
                break;
        }
    }

    private void WriteItems(char open, IEnumerable<object?> items, char close, int depth)
    {
        _text.Append(open);
        var count = 0;
        foreach (var item in items)
        {
            if (count > 0)
                _text.Append(", ");
            if (count++ == MaxItems)
            {
                _text.Append(Cut);
                break;
            }

            Write(item, depth + 1);
        }

        _text.Append(close);
    }

    private void WriteProperties(object value, int depth)
    {
        var properties = value.GetType().GetProperties(BindingFlags.Instance | BindingFlags.Public)
            .Where(property => property.GetMethod is { IsPublic: true } && property.GetIndexParameters().Length == 0);

        _text.Append(TypeNames.Display(value.GetType())).Append(" {");
        var separator = " ";
        foreach (var property in properties)
        {
            _text.Append(separator).Append(property.Name).Append(" = ");
            if (TryRead(property, value, out var content, out var error))
                Write(content, depth + 1);
            else
                _text.Append('<').Append(error).Append('>');
            separator = ", ";
        }

        _text.Append(" }");
    }

    private static bool TryRead(PropertyInfo property, object owner, out object? content, out string? error)
    {
        try
        {
            (content, error) = (property.GetValue(owner), null);
            return true;
        }
        catch (Exception failure)
        {
            (content, error) = (null, (failure.InnerException ?? failure).GetType().Name);
            return false;
        }
    }

    private static bool HasTextOfItsOwn(Type type) =>
        type.Namespace?.StartsWith("System", StringComparison.Ordinal) == true
        || type.GetMethod(nameof(ToString), Type.EmptyTypes) is { } toString
            && toString.DeclaringType != typeof(object)
            && toString.DeclaringType != typeof(ValueType)
            && !toString.IsDefined(typeof(CompilerGeneratedAttribute));

    private static string OneLine(string text) => text.Replace("\r", "\\r").Replace("\n", "\\n");
}
