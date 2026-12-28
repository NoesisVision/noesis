using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Persistence.PostgreSql;

/// <summary>
/// A finished SQL statement. It converts to a <c>string</c>, so it goes wherever SQL goes: to the methods of
/// <c>DatabaseConnections</c>, to those of a repository and to Dapper.
/// <para>
/// The text is written once, when the statement is built. Keep the statement for the lifetime of the application: in a
/// <c>static readonly</c> field, or with <c>Cached(() => …)</c>.
/// </para>
/// </summary>
[ValueObject]
public class Statement
{
    internal Statement(string text) => Text = text;

    public string Text { get; }

    public static implicit operator string(Statement statement) => statement.Text;

    public override string ToString() => Text;
}
