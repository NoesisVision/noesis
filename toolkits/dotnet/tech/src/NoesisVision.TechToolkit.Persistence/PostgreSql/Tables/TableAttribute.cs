using NoesisVision.Annotations.Logical;

namespace NoesisVision.TechToolkit.Persistence.PostgreSql;

/// <summary>
/// The table whose rows the record holds. The columns are the parameters of its primary constructor, so they are written
/// once:
/// <code>
/// [Table("order_items")]
/// public sealed partial record OrderItemRow(Guid OrderId, string Sku, decimal? AgreedPrice);
/// </code>
/// A generator adds <c>OrderItemRow.Table</c> and <c>OrderItemRow.Parameters</c>. The column of <c>AgreedPrice</c> is
/// <c>agreed_price</c>. For a table in a schema, or a column that is not called so, write a class derived from
/// <see cref="Table{TSelf}"/>.
/// </summary>
[AttributeUsage(AttributeTargets.Class, Inherited = false)]
[ValueObject]
public sealed class TableAttribute(string name) : Attribute
{
    public string Name { get; } = name;
}
