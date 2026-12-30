using Npgsql;
using NoesisVision.TechToolkit.Persistence.PostgreSql;
using NoesisVision.TechToolkit.Persistence.Tests.PostgreSql.Support;
using NoesisVision.TechToolkit.Persistence.Tests.Support;
using static NoesisVision.TechToolkit.Persistence.PostgreSql.Sql;

namespace NoesisVision.TechToolkit.Persistence.Tests.PostgreSql;

public sealed class ExpressionTests(Postgres postgres) : SqlTests(postgres)
{
    private static readonly DateTime Noon = new(2026, 3, 31, 12, 15, 30, 250, DateTimeKind.Utc);

    [Fact]
    public async Task A_constant_keeps_its_value_and_its_type()
    {
        await IsKept("it's a \"text\" with \\, @Id, :id, ?, ; -- and /*", "unknown");
        await IsKept("", "unknown");
        await IsKept(true, "boolean");
        await IsKept(false, "boolean");
        await IsKept((short)-5, "smallint");
        await IsKept(int.MinValue, "integer");
        await IsKept(int.MaxValue, "integer");
        await IsKept(5L, "bigint");
        await IsKept(long.MinValue, "bigint");
        await IsKept(-12.50m, "numeric");
        await IsKept(3m, "numeric");
        await IsKept(0.1, "double precision");
        await IsKept(-1.5e300, "double precision");
        await IsKept(double.PositiveInfinity, "double precision");
        await IsKept(double.NaN, "double precision");
        await IsKept(0.1f, "real");
        await IsKept(Guid.Parse("0193f1c4-7b1e-7000-8000-000000000001"), "uuid");
        await IsKept(Noon, "timestamp with time zone");
        await IsKept(DateTime.SpecifyKind(Noon, DateTimeKind.Unspecified), "timestamp without time zone");
        await IsKept(new DateTimeOffset(Noon), "timestamp with time zone");
        await IsKept(new DateOnly(2026, 3, 31), "date");
        await IsKept(new TimeOnly(12, 15, 30, 250), "time without time zone");
        await IsKept(new TimeSpan(30, 15, 30), "interval");
        await IsKept(-new TimeSpan(0, 0, 15, 30, 250), "interval");
        await IsKept(new byte[] { 0, 1, 255 }, "bytea");
        await IsKept(new[] { "a", "b'c" }, "text[]");
        await IsKept(new[] { 1, -2 }, "integer[]");
        await IsKept(new[] { 1.5m }, "numeric[]");
        await IsKept(new[] { Guid.Empty }, "uuid[]");
        await IsKept(Array.Empty<int>(), "integer[]");
        Assert.Equal(Noon, await Value(Literal(Noon.ToLocalTime())));
        Assert.Equal("""{"a": "it's"}""", await Json(new Jsonb("""{"a": "it's"}""")));
        Assert.True(await Value(Literal(new string?[] { null, "a" }).At(1).IsNull()));
    }

    [Fact]
    public async Task The_first_and_the_last_time_of_NET_are_infinite_as_in_a_parameter()
    {
        await IsInfinite(DateTime.MinValue, DateTime.MaxValue);
        await IsInfinite(DateTime.SpecifyKind(DateTime.MinValue, DateTimeKind.Utc), DateTime.SpecifyKind(DateTime.MaxValue, DateTimeKind.Utc));
        await IsInfinite(DateTimeOffset.MinValue, DateTimeOffset.MaxValue);
        await IsInfinite(DateOnly.MinValue, DateOnly.MaxValue);
        Assert.Equal("{-infinity,infinity}", await Value(Literal(new[] { DateOnly.MinValue, DateOnly.MaxValue }).Cast<string>()));
    }

    private async Task IsInfinite<T>(T first, T last)
    {
        Assert.Equal(["-infinity"], await Rows<string>(Select(Literal(first).Cast<string>())));
        Assert.Equal(["infinity"], await Rows<string>(Select(Literal(last).Cast<string>())));
        await using var connection = await Open();
        await using var command = connection.CreateCommand();
        command.CommandText = Select(Literal(first) == Param<T>("First") && Literal(last) == Param<T>("Last"));
        command.Parameters.Add(new NpgsqlParameter<T>("First", first));
        command.Parameters.Add(new NpgsqlParameter<T>("Last", last));
        Assert.Equal(true, await command.ExecuteScalarAsync(TestContext.Current.CancellationToken));
    }

    [Fact]
    public void What_cannot_be_a_constant_is_refused()
    {
        Assert.Throws<DesignError>(() => Literal(new Uri("https://shop.test")));
        Assert.Throws<DesignError>(() => Literal<string>(null!));
        Assert.Throws<DesignError>(() => Literal("\0"));
    }

    [Fact]
    public async Task Numbers_are_calculated()
    {
        Assert.Equal(7, await Value(Literal(1) + 2 * Literal(3)));
        Assert.Equal(9, await Value((Literal(1) + 2) * 3));
        Assert.Equal(4, await Value(Literal(10) - (Literal(4) + 2)));
        Assert.Equal(12, await Value(Literal(10) - Literal(4) + 6));
        Assert.Equal(2, await Value(Literal(12) / (Literal(12) / 2)));
        Assert.Equal(3, await Value(Literal(7) / 2));
        Assert.Equal(3.5m, await Value(Literal(7m) / 2));
        Assert.Equal(1, await Value(Literal(7) % 2));
        Assert.Equal(5, await Value(-Literal(-5)));
        Assert.Equal(-5, await Value(-(Literal(2) + 3)));
        Assert.Equal(5, await Value(-(-Literal(5))));
        Assert.Equal(3, await Value(Literal(1) - -2));
        Assert.Equal(6_000_000_000, await Value(Literal(3_000_000_000L) * 2));
    }

    [Fact]
    public async Task Fractions_are_calculated_with_integers()
    {
        Assert.Equal([101.5m], await Rows<decimal>(Select(o.Total + o.Weight.Cast<decimal>()).From(o).Where(o.Id == 10)));
        Assert.Equal([(101m, 101m)], await Rows<(decimal, decimal)>(Select(o.Total + o.Version, o.Version + o.Total).From(o).Where(o.Id == 10)));
        Assert.Equal([(99m, -99m)], await Rows<(decimal, decimal)>(Select(o.Total - o.Version, o.Version - o.Total).From(o).Where(o.Id == 10)));
        Assert.Equal([(200.50m, 200.50m)], await Rows<(decimal, decimal)>(Select(i.Price * i.Quantity, i.Quantity * i.Price).From(i).Where(i.Sku == "toner")));
        Assert.Equal([(5m, 0.2m)], await Rows<(decimal, decimal)>(
            Select(i.Price / i.Quantity * 5 / 2, i.Quantity / (i.Price * i.Quantity) * 2).From(i).Where(i.OrderId == 11 && i.Sku == "paper")));
        Assert.Equal([4.5], await Rows<double>(Select(o.Weight * o.Version - 3).From(o).Where(o.Id == 11)));
        Assert.Equal([3.5], await Rows<double>(Select((o.Weight + 1) * 1).From(o).Where(o.Id == 11)));
    }

    [Fact]
    public async Task Values_are_cast()
    {
        Assert.Equal("5", await Value(Literal(5).Cast<string>()));
        Assert.Equal(-5L, await Value(Literal(-5).Cast<long>()));
        Assert.Equal(3, await Value((Literal(1) + 2).Cast<int>()));
        Assert.Equal(2.35m, await Value(Literal(2.345m).Cast<decimal>("numeric(10, 2)")));
        Assert.Equal(["1", "2"], await Value(Literal(new[] { 1, 2 }).Cast<string[]>()));
        Assert.Equal("ab", await Value(Literal("abc").Cast<string>("varchar(2)")));
        Assert.Equal(12.0, await Value(Literal("12").Cast<double>("double precision")));
        Assert.Equal(new DateOnly(2026, 3, 31), await Value(Literal(Noon).Cast<DateOnly>()));
        Assert.Equal(
            new DateTime(2026, 3, 31, 12, 15, 30, 250), await Value(Literal(Noon).AtTimeZone("UTC").Cast<DateTime>("timestamp without time zone")));
    }

    [Theory]
    [InlineData("numeric(10, 2)")]
    [InlineData("character varying(10)")]
    [InlineData("TIMESTAMP(3) WITH TIME ZONE")]
    [InlineData("double precision[]")]
    [InlineData("interval day to second(3)")]
    [InlineData("shop.\"Order status\"[]")]
    public void A_type_is_written_as_PostgreSQL_names_it(string type) =>
        Assert.Equal($"select 5::{type}", Select(Literal(5).Cast<int>(type)).Text);

    [Theory]
    [InlineData("int; drop table orders")]
    [InlineData("int union select 2")]
    [InlineData("int from orders")]
    [InlineData("int(4) or true")]
    public void What_is_not_a_type_is_refused(string type) =>
        Assert.Throws<DesignError>(() => Literal(5).Cast<int>(type));

    [Fact]
    public void A_type_of_NET_that_PostgreSQL_does_not_have_is_refused() =>
        Assert.Throws<DesignError>(() => Literal(5).Cast<Uri>());

    [Fact]
    public void A_backslash_does_not_escape_the_quote_whatever_the_settings_of_the_server()
    {
        Assert.Equal(@"select E'\\'' or true --'", Select(@"\' or true --").Text);
        Assert.Equal(@"select E'\\x01ff'::bytea", Select(Literal(new byte[] { 1, 255 })).Text);
    }

    [Fact]
    public async Task Text_is_joined()
    {
        Assert.Equal("a-b", await Value(Literal("a").Concat("-").Concat("b")));
        Assert.Equal([true], await Rows<bool>(Select(c.Name.Concat(c.Email).IsNull()).From(c).Where(c.Id == 2)));
        Assert.Equal(["Bruno."], await Rows<string>(Select(Concat(c.Name, c.Email, ".")).From(c).Where(c.Id == 2)));
        Assert.Equal(["b", "B"], await Rows<string>(
            Select(Unnested.Columns.Letter).From(Unnested).OrderBy(Unnested.Columns.Letter.Collate("C").Desc())));
    }

    [Fact]
    public async Task Times_are_calculated()
    {
        var hour = TimeSpan.FromHours(1);
        var time = Literal(Noon);
        var offset = Literal(new DateTimeOffset(Noon));
        var date = Literal(new DateOnly(2026, 3, 31));

        Assert.Equal(Noon + hour, await Value(time + hour));
        Assert.Equal(Noon - hour, await Value(time - hour));
        Assert.Equal(hour, await Value(time - (time - hour)));
        Assert.Equal(new DateTimeOffset(Noon + hour), await Value(offset + hour));
        Assert.Equal(new DateTimeOffset(Noon - hour), await Value(offset - hour));
        Assert.Equal(hour, await Value(offset + hour - offset));
        Assert.Equal(new DateTime(2026, 4, 30, 12, 15, 30, 250), await Value(time + Interval("1 month")));
        Assert.Equal(new DateOnly(2026, 4, 1), await Value(date + 1));
        Assert.Equal(new DateOnly(2026, 3, 30), await Value(date - 1));
        Assert.Equal(30, await Value(date - new DateOnly(2026, 3, 1)));
        Assert.Equal(new DateTime(2026, 3, 31, 1, 0, 0), await Value(date + hour));
        Assert.Equal(new DateTime(2026, 3, 30, 23, 0, 0), await Value(date - hour));
        Assert.Equal(2 * hour, await Value(Literal(hour) + hour));
        Assert.Equal(TimeSpan.Zero, await Value(Literal(hour) - hour));
        Assert.Equal(3 * hour, await Value(Literal(hour) * 3));
        Assert.Equal(3 * hour, await Value(Literal(3) * Literal(hour)));
        Assert.Equal(hour / 2, await Value(Literal(hour) / 2));
        Assert.Equal(new DateTime(2026, 3, 31, 14, 15, 30, 250), await Value(time.AtTimeZone("Europe/Warsaw")));
        Assert.Equal(new DateTime(2026, 3, 31, 14, 15, 30, 250), await Value(offset.AtTimeZone("Europe/Warsaw")));
        Assert.Equal(Noon, await Value(time.AtTimeZone("Europe/Warsaw").AtTimeZone("Europe/Warsaw")));
    }

    [Fact]
    public async Task An_array_that_is_compared_or_set_keeps_its_type()
    {
        Assert.Equal([3], await ClientsWhere(c.Tags == Literal(Array.Empty<string>())));
        Assert.True(await Value(Literal(new[] { 1L, 2L }) == new[] { 1L, 2L }));
        Assert.Equal([1], await ClientsWhere(ArrayOf<long>(1L) == new[] { 1L } && c.Id == 1));
        await RolledBack(async transaction => Assert.Equal(
            1, await transaction.Run(Update(c).Set(c.Tags, Literal(Array.Empty<string>())).Where(c.Id == 1))));
    }

    [Fact]
    public async Task Arrays_are_compared_and_read()
    {
        Assert.Equal([1], await ClientsWhere(c.Tags.Contains(new[] { "gold" })));
        Assert.Equal([2, 3], await ClientsWhere(c.Tags.IsContainedBy(new[] { "early" })));
        Assert.Equal([1, 2], await ClientsWhere(c.Tags.Overlaps(ArrayOf<string>("early", "late"))));
        Assert.Equal([1], await ClientsWhere(c.Tags.At(1) == "gold"));
        Assert.Equal([1, 2], await ClientsWhere(Literal("early") == Any(c.Tags)));
        Assert.Equal<IEnumerable<int>>([1, 2, 3], await Value(Literal(new[] { 1 }).Concat(new[] { 2, 3 })));
    }

    [Fact]
    public async Task Json_is_read()
    {
        Assert.Equal([1], await ClientsWhere(c.Profile.GetText("city") == "London"));
        Assert.Equal([1], await ClientsWhere(c.Profile.Get("address").GetText("zip") == "N1"));
        Assert.Equal([1], await ClientsWhere(c.Profile.GetPathText(new[] { "address", "zip" }) == "N1"));
        Assert.Equal([1], await ClientsWhere(c.Profile.GetPath(new[] { "address", "zip" }) == new Jsonb("\"N1\"")));
        Assert.Equal([1, 2], await ClientsWhere(c.Profile.Get("langs").Get(0).In(new Jsonb("\"en\""), new Jsonb("\"it\""))));
        Assert.Equal([1], await ClientsWhere(c.Profile.Get("langs").GetText(1) == "fr"));
        Assert.Equal([2], await ClientsWhere(c.Profile.Contains(new Jsonb("""{"langs": ["it"]}"""))));
        Assert.Equal([2], await ClientsWhere(c.Profile.Contains(Param<Jsonb>("Part")), new { Part = """{"city": "Turin"}""" }));
        Assert.Equal([3], await ClientsWhere(c.Profile.IsContainedBy(new Jsonb("""{"city": null}"""))));
        Assert.Equal([1], await ClientsWhere(c.Profile.HasKey("address")));
        Assert.Equal([1, 2], await ClientsWhere(c.Profile.HasAnyKey(new[] { "address", "langs" })));
        Assert.Equal([1], await ClientsWhere(c.Profile.HasAllKeys(new[] { "address", "langs" })));
        Assert.Equal([2], await ClientsWhere(c.Profile.PathExists("""$.langs[*] ? (@ == "it")""")));
        Assert.Equal([2], await ClientsWhere(c.Profile.PathMatches("""$.city == "Turin" """)));
    }

    [Fact]
    public async Task Json_is_changed()
    {
        var json = Literal(new Jsonb("""{"a": 1, "b": {"c": 2}}"""));

        Assert.Equal("""{"a": 1, "b": 3}""", await Json(json.Concat(new Jsonb("""{"b": 3}"""))));
        Assert.Equal("""{"a": 1}""", await Json(json.Without("b")));
        Assert.Equal("""{"a": 1, "b": {}}""", await Json(json.WithoutPath(new[] { "b", "c" })));
    }

    [Fact]
    public async Task What_the_DSL_does_not_have_is_written_by_hand()
    {
        Assert.Equal([12], await OrdersWhere(Raw<int>($"width_bucket({o.Total}, 0, 100, 4)") == 4 && o.Id == 12));
        Assert.Equal(6, await Value(Raw<int>($"{Literal(1) + 2} * 2")));
        var parts = RawRows<(int, string)>($"(select 1, {Literal("a")} union all select 2, 'b')").As("part", (Id, Letter) => new { Id, Letter });
        Assert.Equal([(1, "a"), (2, "b")], await Rows<(int, string)>(Select(parts.All).From(parts).OrderBy(parts.Columns.Id)));
        Assert.Equal([4], await Rows<long>(Select(Raw<long>($"(select count(*) from {new Orders()})"))));
    }

    [Fact]
    public async Task Parameters_are_taken_from_the_properties_of_a_record()
    {
        var search = Params<Search>();

        Assert.Equal([10], await OrdersWhere(
            o.Status == search.Of(row => row.Status) && (search.Of(row => row.PlacedBefore).IsNull() || o.PlacedOn < search.Of(row => row.PlacedBefore)),
            new Search("placed", new DateTime(2026, 2, 1, 0, 0, 0, DateTimeKind.Utc))));
        Assert.Throws<DesignError>(() => search.Of(row => row.Status.Length));
        Assert.Throws<DesignError>(() => Param<int>("Id; drop table orders"));
    }

    private static readonly DerivedTable<Letters> Unnested = Unnest(Literal(new[] { "B", "b" })).As("letters", Letter => new Letters(Letter));

    private async Task IsKept<T>(T value, string type)
    {
        Assert.Equal(value, await Value(Literal(value)));
        Assert.Equal([type], await Rows<string>(Select(Raw<string>($"pg_typeof({Literal(value)})::text"))));
    }

    private sealed record Letters(Column<string> Letter);

    private sealed record Search(string Status, DateTime? PlacedBefore);
}
