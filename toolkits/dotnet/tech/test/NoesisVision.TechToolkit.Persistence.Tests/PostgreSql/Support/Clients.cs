using NoesisVision.TechToolkit.Persistence.PostgreSql;

namespace NoesisVision.TechToolkit.Persistence.Tests.PostgreSql.Support;

public sealed class Clients() : Table<Clients>("clients", schema: "shop")
{
    public Column<int> Id => Column<int>();

    public Column<string> Name => Column<string>();

    public Column<string> Email => Column<string>();

    public Column<int> ReferredBy => Column<int>();

    public Column<bool> IsVip => Column<bool>();

    public Column<string[]> Tags => Column<string[]>();

    public Column<Jsonb> Profile => Column<Jsonb>();

    public Column<DateOnly> JoinedOn => Column<DateOnly>();
}
