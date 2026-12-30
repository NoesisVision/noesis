using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Persistence.PostgreSql;

/// <summary>A <c>case</c> that can have another <c>when</c>, an <c>else</c> or its <c>end</c>.</summary>
[ValueObject]
public readonly struct CaseThen<TWhen, T>
{
    private readonly string _text;

    internal CaseThen(string text) => _text = text;

    public CaseNextWhen<TWhen, T> When(SqlExpression<TWhen> when)
    {
        Operators.RefuseNull(when);

        return new($"{_text} when {when.Text}");
    }

    public CaseElse<T> Else(SqlExpression<T> value) => new($"{_text} else {value.Text}");

    public SqlExpression<T> End() => new($"{_text} end");
}
