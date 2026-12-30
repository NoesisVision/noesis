using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Persistence.PostgreSql;

[ValueObject]
internal sealed class Literal<T> : SqlExpression<T>
{
    internal Literal((string Text, string? Type) written)
        : base(Typed(written), written.Type is null ? Bare(written.Text).Precedence : Precedence.Cast) =>
        // Elements alone do not give an array its type: array[1] is an int[], and array[] is nothing.
        Untyped = typeof(T).IsArray ? this : Bare(written.Text);

    internal override SqlExpression Untyped { get; }

    internal override SqlExpression WithKnownType => typeof(T) == typeof(string) ? Cast<string>() : this;

    private static string Typed((string Text, string? Type) written) =>
        written.Type is null ? written.Text : $"{Bare(written.Text).AtLeast(Precedence.Cast)}::{written.Type}";

    private static SqlExpression<T> Bare(string text) => new(text, text[0] == '-' ? Precedence.Unary : Precedence.Primary);
}
