using System.Linq.Expressions;
using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Persistence.PostgreSql;

/// <summary>The parameters of a statement, by the properties of the object that carries them.</summary>
[ValueObject]
public sealed class Parameters<TParameters>
{
    internal Parameters() { }

    /// <summary><c>@PlacedOn</c>, for <c>Of(row => row.PlacedOn)</c>.</summary>
    public SqlExpression<T> Of<T>(Expression<Func<TParameters, T?>> property) => Sql.Param<T>(PropertyNames.Of(property));

    /// <summary><c>@PlacedOn</c>, for <c>Of(row => row.PlacedOn)</c>.</summary>
    public SqlExpression<T> Of<T>(Expression<Func<TParameters, T?>> property) where T : struct =>
        Sql.Param<T>(PropertyNames.Of(property));
}
