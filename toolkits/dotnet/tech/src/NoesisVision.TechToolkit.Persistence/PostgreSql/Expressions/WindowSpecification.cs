using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Persistence.PostgreSql;

/// <summary>What <c>over (…)</c> takes.</summary>
[ValueObject]
public class WindowSpecification
{
    internal WindowSpecification(string text) => Text = text;

    internal string Text { get; }
}
