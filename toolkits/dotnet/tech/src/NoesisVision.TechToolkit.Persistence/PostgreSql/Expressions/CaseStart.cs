using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Persistence.PostgreSql;

/// <summary>A <c>case</c> that needs its first <c>when</c>.</summary>
[ValueObject]
public readonly struct CaseStart<TWhen>
{
    private readonly string _text;

    internal CaseStart(string text) => _text = text;

    public CaseWhen<TWhen> When(SqlExpression<TWhen> when)
    {
        Operators.RefuseNull(when);

        return new($"{_text} when {when.Text}");
    }
}
