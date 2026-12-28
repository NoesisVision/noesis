using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Persistence.PostgreSql;

/// <summary>The first <c>when</c> of a <c>case</c>, which needs its <c>then</c>.</summary>
[ValueObject]
public readonly struct CaseWhen<TWhen>
{
    private readonly string _text;

    internal CaseWhen(string text) => _text = text;

    public CaseThen<TWhen, T> Then<T>(SqlExpression<T> value) => new($"{_text} then {value.Text}");

    [ConstantsOnly]
    public CaseThen<TWhen, T> Then<T>(T value) where T : IEquatable<T> => Then(Literals.Of(value));
}
