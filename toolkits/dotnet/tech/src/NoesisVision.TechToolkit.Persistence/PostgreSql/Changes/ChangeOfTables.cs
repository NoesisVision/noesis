using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Persistence.PostgreSql;

/// <summary>An <c>update</c> or a <c>delete</c> that can still have a <c>where</c>.</summary>
[ValueObject]
public class ChangeOfTables : DataChange
{
    internal ChangeOfTables(string text) : base(text) { }

    public DataChange Where(SqlExpression<bool> condition) => new($"{Text}\nwhere {condition.Text}");
}
