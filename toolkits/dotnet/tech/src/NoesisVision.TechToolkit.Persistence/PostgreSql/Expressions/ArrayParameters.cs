using System.Linq.Expressions;
using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Persistence.PostgreSql;

/// <summary>The parameters that <c>WithColumns</c> and <c>WithChanges</c> make of many rows: one array for each property.</summary>
[ValueObject]
public sealed class ArrayParameters<TRow>
{
    private readonly string _prefix;

    internal ArrayParameters(string prefix) => _prefix = prefix;

    /// <summary><c>@ItemsSku</c>, for the prefix <c>Items</c> and <c>Of(item => item.Sku)</c>.</summary>
    public SqlExpression<T[]> Of<T>(Expression<Func<TRow, T?>> property) => Sql.Param<T[]>(_prefix + PropertyNames.Of(property));

    /// <summary><c>@ItemsSku</c>, for the prefix <c>Items</c> and <c>Of(item => item.Sku)</c>.</summary>
    public SqlExpression<T[]> Of<T>(Expression<Func<TRow, T?>> property) where T : struct =>
        Sql.Param<T[]>(_prefix + PropertyNames.Of(property));
}
