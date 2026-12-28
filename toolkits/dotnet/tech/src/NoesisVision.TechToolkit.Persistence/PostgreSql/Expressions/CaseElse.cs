using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Persistence.PostgreSql;

/// <summary>A <c>case</c> that needs its <c>end</c>.</summary>
[ValueObject]
public readonly struct CaseElse<T>
{
    private readonly string _text;

    internal CaseElse(string text) => _text = text;

    public SqlExpression<T> End() => new($"{_text} end");
}
