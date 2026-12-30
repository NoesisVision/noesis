using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Persistence.PostgreSql;

/// <summary>An expression of SQL, of any type.</summary>
[ValueObject]
public abstract class SqlExpression : Selectable, GroupingElement, Ordering
{
    private protected SqlExpression(string text, Precedence precedence)
    {
        Text = text;
        Precedence = precedence;
    }

    internal string Text { get; }

    internal Precedence Precedence { get; }

    internal abstract Type ValueType { get; }

    internal virtual SqlExpression Untyped => this;

    internal virtual SqlExpression WithKnownType => this;

    string SqlNode.Text => Text;

    public override string ToString() => Text;

    internal string AtLeast(Precedence lowest) => Precedence >= lowest ? Text : $"({Text})";

    internal string Above(Precedence outer) => Precedence > outer ? Text : $"({Text})";
}
