using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Persistence.PostgreSql;

/// <summary>
/// A finished SQL statement, which converts to a <c>string</c>. Its text is written once, when the statement is built.
/// </summary>
[ValueObject]
public class Statement
{
    internal Statement(string text) => Text = text;

    public string Text { get; }

    public static implicit operator string(Statement statement) => statement.Text;

    public override string ToString() => Text;
}
