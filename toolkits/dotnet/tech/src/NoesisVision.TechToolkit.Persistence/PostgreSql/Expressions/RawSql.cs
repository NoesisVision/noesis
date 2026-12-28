using System.Runtime.CompilerServices;
using System.Text;
using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Persistence.PostgreSql;

/// <summary>
/// SQL written by hand, as an interpolated string: <c>Raw&lt;bool&gt;($"{o.Period} &amp;&amp; {other}")</c>. A hole takes
/// only what the DSL has written, so no value of the application can become SQL. A <c>string</c> variable does not compile.
/// </summary>
[InterpolatedStringHandler]
[ValueObject]
public readonly struct RawSql
{
    private readonly StringBuilder _text;

    public RawSql(int literalLength, int formattedCount) => _text = new StringBuilder(literalLength + formattedCount * 16);

    internal string Text => _text.ToString();

    public void AppendLiteral(string sql) => _text.Append(sql);

    public void AppendFormatted(SqlExpression expression) => _text.Append(expression.Above(Precedence.Cast));

    public void AppendFormatted(SqlNode node) => _text.Append(node.Text);
}
