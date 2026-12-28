using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Persistence.PostgreSql;

/// <summary>A value to insert or to set: an expression, a constant, <c>Default</c>, <c>Null</c> or a query of one value.</summary>
[ValueObject]
public readonly struct Assigned<T>
{
    private readonly string? _text;

    private Assigned(string text) => _text = text;

    internal string Text => _text ?? throw new DesignError("A value to insert or to set is missing.");

    public static implicit operator Assigned<T>(SqlExpression<T> expression) => new(expression.Untyped.Text);

    [ConstantsOnly]
    public static implicit operator Assigned<T>(T value) => new(Literals.Of(value).Untyped.Text);

    public static implicit operator Assigned<T>(Query<T> query) => new(query.InParentheses);

    public static implicit operator Assigned<T>(NullKeyword _) => new("null");

    public static implicit operator Assigned<T>(DefaultKeyword _) => new("default");
}
