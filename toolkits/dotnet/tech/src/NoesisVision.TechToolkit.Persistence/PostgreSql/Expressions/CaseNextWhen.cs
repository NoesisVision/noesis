using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Persistence.PostgreSql;

/// <summary>Another <c>when</c> of a <c>case</c>, which needs its <c>then</c>.</summary>
[ValueObject]
public readonly struct CaseNextWhen<TWhen, T>
{
    private readonly string _text;

    internal CaseNextWhen(string text) => _text = text;

    public CaseThen<TWhen, T> Then(SqlExpression<T> value) => new($"{_text} then {value.Text}");
}
