using Dapper;
using NodaTime;
using Npgsql;
using NoesisVision.TechToolkit.Persistence.Dapper;
using NoesisVision.TechToolkit.Persistence.PostgreSql;
using NoesisVision.TechToolkit.Persistence.Tests.PostgreSql.Support;
using NoesisVision.TechToolkit.Persistence.Tests.Support;
using static NoesisVision.TechToolkit.Persistence.PostgreSql.Sql;

namespace NoesisVision.TechToolkit.Persistence.Tests.PostgreSql;

public sealed class NodaTimeTests(Postgres postgres) : SqlTests(postgres)
{
    private static readonly Deliveries d = new Deliveries().As("d");

    private static readonly LocalDate Date = new(2026, 3, 31);

    private static readonly LocalTime Time = new(12, 15, 30, 250);

    private static readonly LocalDateTime Noon = Date + Time;

    private static readonly Instant NoonInUtc = Noon.InUtc().ToInstant();

    private static readonly Duration Hour = Duration.FromHours(1);

    private static readonly Period Month = Period.FromMonths(1);

    private readonly Postgres _postgres = postgres;

    protected override ValueTask<NpgsqlConnection> Open() => _postgres.OpenWithNodaTime();

    [Fact]
    public async Task A_constant_keeps_its_value_and_its_type()
    {
        await IsKept(NoonInUtc, "timestamp with time zone");
        await IsKept(NoonInUtc.PlusNanoseconds(1000), "timestamp with time zone");
        await IsKept(Instant.FromUtc(-43, 3, 15, 12, 0), "timestamp with time zone");
        await IsKept(Instant.MinValue, "timestamp with time zone");
        await IsKept(Instant.MaxValue, "timestamp with time zone");
        await IsKept(Noon, "timestamp without time zone");
        await IsKept(new LocalDateTime(-43, 3, 15, 12, 0), "timestamp without time zone");
        await IsKept(LocalDateTime.MinIsoValue, "timestamp without time zone");
        await IsKept(LocalDateTime.MaxIsoValue, "timestamp without time zone");
        await IsKept(Date, "date");
        await IsKept(new LocalDate(-43, 3, 15), "date");
        await IsKept(LocalDate.MinIsoValue, "date");
        await IsKept(LocalDate.MaxIsoValue, "date");
        await IsKept(Time, "time without time zone");
        await IsKept(LocalTime.Midnight, "time without time zone");
        await IsKept(Hour * 30.5, "interval");
        await IsKept(-Duration.FromMilliseconds(1500), "interval");
        await IsKept(Duration.Zero, "interval");
        await IsKept(Period.Zero, "interval");
        await IsKept(Month, "interval");
        await IsKept(new PeriodBuilder { Years = 1, Months = 2, Days = 3, Hours = 4, Minutes = 5, Seconds = 6, Milliseconds = 7 }.Build(), "interval");
        await IsKept(new[] { NoonInUtc, NoonInUtc + Hour }, "timestamp with time zone[]");
        await IsKept(new[] { Date }, "date[]");
        Assert.Equal(
            "1 mon -3 days +04:00:00",
            await Value(Literal(new PeriodBuilder { Months = 1, Days = -3, Hours = 4 }.Build()).Cast<string>()));
        Assert.Equal(Period.FromDays(14), await Value(Literal(Period.FromWeeks(2))));
        Assert.Equal("24:00:00", await Value(Literal(Period.FromHours(24)).Cast<string>()));
        Assert.Equal(12L, await Value(Extract(DatePart.Microseconds, Literal(Period.FromTicks(100) + Period.FromNanoseconds(2000))).Cast<long>()));
    }

    [Fact]
    public async Task A_parameter_without_a_value_keeps_its_type()
    {
        await using var connection = await Open();

        await IsNullOf<Instant?>("timestamp with time zone");
        await IsNullOf<LocalDateTime?>("timestamp without time zone");
        await IsNullOf<LocalDate?>("date");
        await IsNullOf<LocalTime?>("time without time zone");
        await IsNullOf<Period>("interval");
        await IsNullOf<Duration?>("interval");

        async Task IsNullOf<T>(string type) => Assert.Equal(
            (true, type),
            await connection.QuerySingleAsync<(bool, string)>("select @Value is null, pg_typeof(@Value)::text", new Without<T>(default)));
    }

    private sealed record Without<T>(T? Value);

    [Fact]
    public async Task A_cast_takes_the_type_of_PostgreSQL()
    {
        Assert.Equal(NoonInUtc, await Value(Literal("2026-03-31 12:15:30.25Z").Cast<Instant>()));
        Assert.Equal(Noon, await Value(Literal("2026-03-31 12:15:30.25").Cast<LocalDateTime>()));
        Assert.Equal(Date, await Value(Literal(Noon).Cast<LocalDate>()));
        Assert.Equal(Time, await Value(Literal(Noon).Cast<LocalTime>()));
        Assert.Equal(Month, await Value(Literal("1 month").Cast<Period>()));
        Assert.Equal(Hour, await Value(Literal("1 hour").Cast<Duration>()));
    }

    [Fact]
    public async Task An_instant_is_calculated()
    {
        var time = Literal(NoonInUtc);

        Assert.Equal(NoonInUtc + Hour, await Value(time + Hour));
        Assert.Equal(NoonInUtc - Hour, await Value(time - Hour));
        Assert.Equal(Instant.FromUtc(2026, 4, 30, 12, 15, 30) + Duration.FromMilliseconds(250), await Value(time + Month));
        Assert.Equal(Instant.FromUtc(2026, 2, 28, 12, 15, 30) + Duration.FromMilliseconds(250), await Value(time - Month));
        Assert.Equal(NoonInUtc + Hour, await Value(time + Interval("1 hour")));
        Assert.Equal(NoonInUtc - Hour, await Value(time - Interval("1 hour")));
        Assert.Equal(Hour * 49, await Value(time + Hour * 49 - time));
        Assert.Equal(Noon.PlusHours(2), await Value(time.AtTimeZone("Europe/Warsaw")));
    }

    [Fact]
    public async Task A_local_date_and_time_is_calculated()
    {
        var time = Literal(Noon);

        Assert.Equal(Noon.PlusHours(1), await Value(time + Hour));
        Assert.Equal(Noon.PlusHours(-1), await Value(time - Hour));
        Assert.Equal(Noon.PlusMonths(1), await Value(time + Month));
        Assert.Equal(Noon.PlusMonths(-1), await Value(time - Month));
        Assert.Equal(Noon.PlusHours(1), await Value(time + Interval("1 hour")));
        Assert.Equal(Noon.PlusHours(-1), await Value(time - Interval("1 hour")));
        Assert.Equal(Period.FromDays(2) + Period.FromHours(1), await Value(time + Hour * 49 - time));
        Assert.Equal(NoonInUtc - Hour * 2, await Value(time.AtTimeZone("Europe/Warsaw")));
    }

    [Fact]
    public async Task A_date_is_calculated()
    {
        var date = Literal(Date);

        Assert.Equal(new LocalDate(2026, 4, 1), await Value(date + 1));
        Assert.Equal(new LocalDate(2026, 3, 30), await Value(date - 1));
        Assert.Equal(30, await Value(date - new LocalDate(2026, 3, 1)));
        Assert.Equal(new LocalDateTime(2026, 4, 30, 0, 0), await Value(date + Month));
        Assert.Equal(new LocalDateTime(2026, 2, 28, 0, 0), await Value(date - Month));
        Assert.Equal(new LocalDateTime(2026, 3, 31, 1, 0), await Value(date + Hour));
        Assert.Equal(new LocalDateTime(2026, 3, 30, 23, 0), await Value(date - Hour));
        Assert.Equal(new LocalDateTime(2026, 3, 31, 1, 0), await Value(date + Interval("1 hour")));
        Assert.Equal(new LocalDateTime(2026, 3, 30, 23, 0), await Value(date - Interval("1 hour")));
    }

    [Fact]
    public async Task Intervals_are_calculated()
    {
        Assert.Equal(Period.FromMonths(2), await Value(Literal(Month) + Month));
        Assert.Equal(Period.Zero, await Value(Literal(Month) - Month));
        Assert.Equal(Period.FromMonths(3), await Value(Literal(Month) * 3));
        Assert.Equal(Period.FromMonths(3), await Value(Literal(3) * Literal(Month)));
        Assert.Equal(Period.FromDays(15), await Value(Literal(Month) / 2));
        Assert.Equal(Hour * 2, await Value(Literal(Hour) + Hour));
        Assert.Equal(Duration.Zero, await Value(Literal(Hour) - Hour));
        Assert.Equal(Hour * 3, await Value(Literal(Hour) * 3));
        Assert.Equal(Hour * 3, await Value(Literal(3) * Literal(Hour)));
        Assert.Equal(Hour / 2, await Value(Literal(Hour) / 2));
    }

    [Fact]
    public async Task Functions_without_a_time_are_converted()
    {
        Assert.Equal("now()", Now().ToInstant().ToString());
        Assert.Equal("(now() - interval '1 hour')::text", (Now() - Interval("1 hour")).ToInstant().Cast<string>().ToString());
        Assert.True(await Value(Now().ToInstant() == CurrentTimestamp.ToInstant() && ClockTimestamp().ToInstant() >= Now().ToInstant()));
        Assert.True(await Value(LocalTimestamp.ToLocalDateTime().Cast<LocalDate>() == CurrentDate.ToLocalDate()));
        Assert.Equal(Date, await Value(MakeDate(2026, 3, 31).ToLocalDate()));
        Assert.Equal(NodaConstants.UnixEpoch, await Value(ToTimestamp(Literal(0.0)).ToInstant()));
        Assert.Equal(Month, await Value(Interval("1 month").ToPeriod()));
        Assert.Equal(Hour * 1.5, await Value(Interval("90 minutes").ToDuration()));
    }

    [Fact]
    public async Task Functions_of_times()
    {
        var instant = Literal(NoonInUtc);
        var local = Literal(Noon);
        var origin = new LocalDateTime(2026, 1, 1, 0, 0);

        Assert.Equal(Instant.FromUtc(2026, 3, 1, 0, 0), await Value(DateTrunc(DatePart.Month, instant)));
        Assert.Equal(new LocalDateTime(2026, 3, 31, 0, 0), await Value(DateTrunc(DatePart.Day, local)));
        Assert.Equal(Instant.FromUtc(2026, 3, 31, 12, 0), await Value(DateBin(Hour / 2, instant, origin.InUtc().ToInstant())));
        Assert.Equal(Instant.FromUtc(2026, 3, 31, 12, 0), await Value(DateBin(Interval("30 minutes"), instant, origin.InUtc().ToInstant())));
        Assert.Equal(new LocalDateTime(2026, 3, 31, 12, 0), await Value(DateBin(Hour / 2, local, origin)));
        Assert.Equal(new LocalDateTime(2026, 3, 31, 12, 0), await Value(DateBin(Interval("30 minutes"), local, origin)));
        Assert.Equal(2026m, await Value(Extract(DatePart.Year, instant)));
        Assert.Equal(3m, await Value(Extract(DatePart.Month, local)));
        Assert.Equal(31m, await Value(Extract(DatePart.Day, Literal(Date))));
        Assert.Equal(12m, await Value(Extract(DatePart.Hour, Literal(Time))));
        Assert.Equal(1m, await Value(Extract(DatePart.Month, Literal(Month))));
        Assert.Equal(3600m, await Value(Extract(DatePart.Epoch, Literal(Hour))));
        Assert.Equal(Month, await Value(Age(instant, Instant.FromUtc(2026, 2, 28, 12, 15, 30) + Duration.FromMilliseconds(250)) - Period.FromDays(3)));
        Assert.Equal(Period.FromYears(1), await Value(Age(local, Noon.PlusYears(-1))));
        Assert.Equal("31.03.2026", await Value(ToChar(instant, "DD.MM.YYYY")));
        Assert.Equal("12:15", await Value(ToChar(local, "HH24:MI")));
        Assert.Equal("2026", await Value(ToChar(Literal(Date), "YYYY")));
        Assert.Equal("01", await Value(ToChar(Literal(Month), "MM")));
        Assert.Equal("01:30", await Value(ToChar(Literal(Hour * 1.5), "HH24:MI")));
    }

    [Fact]
    public async Task Series_of_times()
    {
        var first = new LocalDateTime(2026, 1, 1, 0, 0);
        var firstInUtc = first.InUtc().ToInstant();
        LocalDateTime[] months = [first, first.PlusMonths(1)];
        LocalDateTime[] hours = [first, first.PlusHours(1)];

        Assert.Equal(months, await RowsOf(GenerateSeries(first, first.PlusMonths(1), Month)));
        Assert.Equal(months, await RowsOf(GenerateSeries(first, first.PlusMonths(1), Interval("1 month"))));
        Assert.Equal(hours, await RowsOf(GenerateSeries(first, first.PlusHours(1), Hour)));
        Assert.Equal(InUtc(months), await RowsOf(GenerateSeries(firstInUtc, Instant.FromUtc(2026, 2, 1, 0, 0), Month)));
        Assert.Equal(InUtc(months), await RowsOf(GenerateSeries(firstInUtc, Instant.FromUtc(2026, 2, 1, 0, 0), Interval("1 month"))));
        Assert.Equal(InUtc(hours), await RowsOf(GenerateSeries(firstInUtc, firstInUtc + Hour, Hour)));
    }

    [Fact]
    public async Task Aggregates_and_windows_of_times()
    {
        Assert.Equal(Hour * 78.5, await OfDeliveries(Sum(d.Travel)));
        Assert.Equal(Hour * 39.25, await OfDeliveries(Avg(d.Travel)));
        Assert.Equal(new PeriodBuilder { Years = 2, Months = 6, Days = 3 }.Build(), await OfDeliveries(Sum(d.Warranty)));
        Assert.Equal(Period.FromYears(1), await OfDeliveries(Avg(d.Id * Literal(Period.FromMonths(8)))));
        Assert.Equal(Instant.FromUtc(2026, 2, 10, 9, 0), await OfDeliveries(Max(d.ShippedAt)));
        Assert.Equal([1L, 1L], await Counts(OrderBy(d.ShippedAt).RangeBetween(Preceding(Period.FromDays(7)), Following(Period.FromDays(7)))));
        Assert.Equal([2L, 2L], await Counts(OrderBy(d.ShippedAt).RangeBetween(Preceding(Hour * 24 * 40), Following(Hour * 24 * 40))));
    }

    [Fact]
    public async Task Dapper_reads_and_writes_the_types()
    {
        var delivery = new Delivery(4, NoonInUtc, Noon, Date, Time, Period.FromMonths(6), Hour * 30);
        var empty = new Delivery(5, null, null, null, null, null, null);
        var row = Params<Delivery>();
        var insert = InsertInto(d, d.Id, d.ShippedAt, d.ArrivedAt, d.DueOn, d.OpensAt, d.Warranty, d.Travel).Values(
            row.Of(r => r.Id), row.Of(r => r.ShippedAt), row.Of(r => r.ArrivedAt), row.Of(r => r.DueOn),
            row.Of(r => r.OpensAt), row.Of(r => r.Warranty), row.Of(r => r.Travel));

        await RolledBack(async transaction =>
        {
            await transaction.Run(insert, delivery);
            await transaction.Run(insert, empty);

            Assert.Equal([delivery, empty], await transaction.Rows<Delivery>(Added));
            Assert.Equal([NoonInUtc], await transaction.Rows<Instant>(Select(d.ShippedAt).From(d).Where(d.Id == 4)));
        });
    }

    [Fact]
    public async Task Many_rows_are_written_as_arrays()
    {
        Delivery[] deliveries =
        [
            new(4, NoonInUtc, Noon, Date, Time, Period.FromMonths(6), Hour * 30),
            new(5, null, null, null, null, null, null),
        ];
        var added = ArrayParams<Delivery>("Added");
        var rows = Unnest(
                added.Of(r => r.Id), added.Of(r => r.ShippedAt), added.Of(r => r.ArrivedAt), added.Of(r => r.DueOn),
                added.Of(r => r.OpensAt), added.Of(r => r.Warranty), added.Of(r => r.Travel))
            .As("added", (Id, ShippedAt, ArrivedAt, DueOn, OpensAt, Warranty, Travel) =>
                new { Id, ShippedAt, ArrivedAt, DueOn, OpensAt, Warranty, Travel });
        var a = rows.Columns;

        await RolledBack(async transaction =>
        {
            await transaction.Run(
                InsertInto(d, d.Id, d.ShippedAt, d.ArrivedAt, d.DueOn, d.OpensAt, d.Warranty, d.Travel)
                    .Select(Select(a.Id, a.ShippedAt, a.ArrivedAt, a.DueOn, a.OpensAt, a.Warranty, a.Travel).From(rows)),
                new global::Dapper.DynamicParameters().WithColumns("Added", deliveries));

            Assert.Equal(deliveries, await transaction.Rows<Delivery>(Added));
        });
    }

    [Fact]
    public async Task A_condition_takes_parameters()
    {
        var statement = Select(d.Id).From(d)
            .Where(d.ShippedAt >= Param<Instant>("From") && d.DueOn == Any(Param<LocalDate[]>("Days")) && d.Travel > Param<Duration>("Longest"));

        Assert.Equal([1], await Rows<int>(statement, new
        {
            From = Instant.FromUtc(2026, 1, 1, 0, 0),
            Days = new[] { new LocalDate(2026, 1, 13), new LocalDate(2026, 2, 10) },
            Longest = Duration.FromDays(2),
        }));
    }

    [Fact]
    public async Task An_interval_with_months_is_no_duration() =>
        await Assert.ThrowsAnyAsync<Exception>(() => Rows<Duration>(Select(d.Warranty).From(d).Where(d.Id == 1)));

    [Fact]
    public async Task A_DateTime_is_still_a_parameter() =>
        Assert.Equal([10], await OrdersWhere(
            o.PlacedOn == Param<DateTime>("PlacedOn"), new { PlacedOn = new DateTime(2026, 1, 10, 8, 30, 0, DateTimeKind.Utc) }));

    private static Statement Added { get; } =
        Select(new { d.Id, d.ShippedAt, d.ArrivedAt, d.DueOn, d.OpensAt, d.Warranty, d.Travel }).From(d).Where(d.Id > 3).OrderBy(d.Id);

    private static Instant[] InUtc(LocalDateTime[] times) => [.. times.Select(time => time.InUtc().ToInstant())];

    [Fact]
    public async Task Every_time_of_the_system_clock_is_kept_as_it_is()
    {
        var clock = new Time.SystemClock();
        for (var reading = 0; reading < 20; reading++)
            await IsKept(clock.Now(), "timestamp with time zone");
    }

    private async Task IsKept<T>(T value, string type)
    {
        Assert.Equal(value, await Value(Literal(value)));
        Assert.Equal(type, await Value(Raw<string>($"pg_typeof({Literal(value)})::text")));
    }

    private async Task<T> OfDeliveries<T>(SqlExpression<T> aggregate) => Assert.Single(await Rows<T>(Select(aggregate).From(d).Where(d.Id < 3)));

    private Task<IReadOnlyList<long>> Counts(WindowSpecification window) =>
        Rows<long>(Select(Count().Over(window)).From(d).Where(d.Id < 3));

    private async Task<IReadOnlyList<T>> RowsOf<T>(RowSource<T> source)
    {
        var rows = source.As("source", Item => new { Item });

        return await Value(ArrayOf(Select(rows.Columns.Item).From(rows)));
    }

    private sealed record Delivery(
        int Id, Instant? ShippedAt, LocalDateTime? ArrivedAt, LocalDate? DueOn, LocalTime? OpensAt, Period? Warranty, Duration? Travel);
}
