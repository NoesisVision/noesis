using NoesisVision.TechToolkit.Persistence.PostgreSql;

namespace NoesisVision.TechToolkit.Persistence.Tests.PostgreSql.Support;

public sealed class Stock() : Table<Stock>("stock", schema: "shop")
{
    public Column<string> Sku => Column<string>();

    public Column<int> Quantity => Column<int>();

    public Column<string> Shelf => Column<string>();

    public Column<int> Rank => Column<int>("order");
}
