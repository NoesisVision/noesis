using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Persistence.PostgreSql;

/// <summary>A statement that returns rows: a query, or a change with <c>returning</c>.</summary>
[ValueObject]
public class Statement<TRow> : Statement
{
    internal Statement(string text) : base(text) { }
}
