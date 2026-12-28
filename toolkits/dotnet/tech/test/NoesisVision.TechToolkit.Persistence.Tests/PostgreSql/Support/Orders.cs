using NoesisVision.TechToolkit.Persistence.PostgreSql;

namespace NoesisVision.TechToolkit.Persistence.Tests.PostgreSql.Support;

public sealed class Orders() : Table<Orders>("orders", schema: "shop")
{
    public Column<int> Id => Column<int>();

    public Column<int> ClientId => Column<int>();

    public Column<string> Status => Column<string>();

    public Column<decimal> Total => Column<decimal>();

    public Column<double> Weight => Column<double>();

    public Column<DateTime> PlacedOn => Column<DateTime>();

    public Column<int> Version => Column<int>();
}
