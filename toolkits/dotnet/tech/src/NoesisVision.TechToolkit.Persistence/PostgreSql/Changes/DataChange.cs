using System.Runtime.CompilerServices;
using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Persistence.PostgreSql;

/// <summary>An <c>insert</c>, <c>update</c>, <c>delete</c> or <c>merge</c> that can still return rows.</summary>
[ValueObject]
public partial class DataChange : Statement
{
    internal DataChange(string text) : base(text) { }

    /// <summary>Returns columns with names: <c>Returning(new { o.Id })</c>.</summary>
    [OverloadResolutionPriority(-1)]
    public Statement<Named<TColumns>> Returning<TColumns>(TColumns columns) where TColumns : class =>
        new($"{Text}\nreturning {Shapes.SelectListOf(columns)}");

    [Obsolete("To return every column of a table, write Returning(o.All).", error: true)]
    public Statement<AnyRow> Returning(TableReference table) => throw new NotSupportedException();

    /// <summary>Returns <c>o.*</c>, or more than 16 columns.</summary>
    public Statement<AnyRow> Returning(Selectable column, params Selectable[] columns) => ReturningRow<AnyRow>([column, .. columns]);

    private Statement<TRow> ReturningRow<TRow>(params Selectable[] columns) => new($"{Text}\nreturning {Lists.Of(columns)}");
}
