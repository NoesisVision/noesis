using NoesisVision.TechToolkit.Persistence.PostgreSql;

namespace NoesisVision.TechToolkit.Persistence.Tests.PostgreSql.Support;

public sealed class OrderItems() : Table<OrderItems>("order_items", schema: "shop")
{
    public Column<int> OrderId => Column<int>();

    public Column<string> Sku => Column<string>();

    public Column<decimal> Price => Column<decimal>();

    public Column<int> Quantity => Column<int>();
}
