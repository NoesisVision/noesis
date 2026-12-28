using NodaTime;
using NoesisVision.TechToolkit.Persistence.PostgreSql;

namespace NoesisVision.TechToolkit.Persistence.Tests.PostgreSql.Support;

public sealed class Deliveries() : Table<Deliveries>("deliveries", schema: "shop")
{
    public Column<int> Id => Column<int>();

    public Column<Instant> ShippedAt => Column<Instant>();

    public Column<LocalDateTime> ArrivedAt => Column<LocalDateTime>();

    public Column<LocalDate> DueOn => Column<LocalDate>();

    public Column<LocalTime> OpensAt => Column<LocalTime>();

    public Column<Period> Warranty => Column<Period>();

    public Column<Duration> Travel => Column<Duration>();
}
