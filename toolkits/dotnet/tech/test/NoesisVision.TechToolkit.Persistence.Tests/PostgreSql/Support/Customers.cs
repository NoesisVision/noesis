using NoesisVision.TechToolkit.Persistence.PostgreSql;

namespace NoesisVision.TechToolkit.Persistence.Tests.PostgreSql.Support;

public sealed class Customers() : Table<Customers>("customers")
{
    public Column<Guid> Id => Column<Guid>();

    public Column<string> Name => Column<string>();

    public Column<string> Email => Column<string>();

    public Column<int> Version => Column<int>();
}
