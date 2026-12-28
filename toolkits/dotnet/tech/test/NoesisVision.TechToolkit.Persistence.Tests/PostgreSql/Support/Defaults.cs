using NoesisVision.TechToolkit.Persistence.PostgreSql;

namespace NoesisVision.TechToolkit.Persistence.Tests.PostgreSql.Support;

public sealed class Defaults() : Table<Defaults>("defaults", schema: "shop")
{
    public Column<int> Id => Column<int>();

    public Column<string> Note => Column<string>();
}
