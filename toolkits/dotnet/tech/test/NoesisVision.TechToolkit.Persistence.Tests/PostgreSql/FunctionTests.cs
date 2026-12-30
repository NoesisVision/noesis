using NoesisVision.TechToolkit.Persistence.PostgreSql;
using NoesisVision.TechToolkit.Persistence.Tests.PostgreSql.Support;
using NoesisVision.TechToolkit.Persistence.Tests.Support;
using static NoesisVision.TechToolkit.Persistence.PostgreSql.Sql;

namespace NoesisVision.TechToolkit.Persistence.Tests.PostgreSql;

public sealed class FunctionTests(Postgres postgres) : SqlTests(postgres)
{
    private static readonly DateTime Noon = new(2026, 3, 31, 12, 15, 30, DateTimeKind.Utc);

    [Fact]
    public async Task Text_values()
    {
        Assert.Equal("ada", await Value(Lower("Ada")));
        Assert.Equal("ADA", await Value(Upper("Ada")));
        Assert.Equal("Ada Lovelace", await Value(InitCap("ada lovelace")));
        Assert.Equal(3, await Value(Length("Ada")));
        Assert.Equal("a", await Value(Trim(" a ")));
        Assert.Equal("a", await Value(Trim("-a-", "-")));
        Assert.Equal("a ", await Value(LTrim(" a ")));
        Assert.Equal("a-", await Value(LTrim("-a-", "-")));
        Assert.Equal(" a", await Value(RTrim(" a ")));
        Assert.Equal("-a", await Value(RTrim("-a-", "-")));
        Assert.Equal("cde", await Value(Substring("abcde", 3)));
        Assert.Equal("cd", await Value(Substring("abcde", 3, 2)));
        Assert.Equal("ab", await Value(Left("abcde", 2)));
        Assert.Equal("de", await Value(Right("abcde", 2)));
        Assert.Equal("007", await Value(LPad("7", 3, "0")));
        Assert.Equal("700", await Value(RPad("7", 3, "0")));
        Assert.Equal("axc", await Value(Replace("abc", "b", "x")));
        Assert.Equal("ababab", await Value(Repeat("ab", 3)));
        Assert.Equal("cba", await Value(Reverse("abc")));
        Assert.Equal(2, await Value(StrPos("abc", "b")));
        Assert.Equal("b", await Value(SplitPart("a,b,c", ",", 2)));
        Assert.True(await Value(StartsWith("abc", "ab")));
        Assert.Equal("a, c", await Value(ConcatWs(", ", "a", Null, "c")));
        Assert.Equal("a has 2", await Value(Format("%s has %s", Literal("a"), Literal(2))));
        Assert.Equal("x-b1", await Value(RegexpReplace("a1-b1", "[a-z][0-9]", "x")));
        Assert.Equal("x-x", await Value(RegexpReplace("A1-b1", "[a-z][0-9]", "x", "gi")));
        Assert.Equal(["a", "1"], await Value(RegexpMatch("a1", "([a-z])([0-9])")));
        Assert.Equal("900150983cd24fb0d6963f7d28e17f72", await Value(Md5("abc")));
    }

    [Fact]
    public async Task Number_values()
    {
        Assert.Equal(5, await Value(Abs(Literal(-5))));
        Assert.Equal(3m, await Value(Ceiling(Literal(2.1m))));
        Assert.Equal(2m, await Value(Floor(Literal(2.9m))));
        Assert.Equal(3m, await Value(Round(Literal(2.5m))));
        Assert.Equal(2.35m, await Value(Round(Literal(2.345m), 2)));
        Assert.Equal(2m, await Value(Trunc(Literal(2.9m))));
        Assert.Equal(2.34m, await Value(Trunc(Literal(2.345m), 2)));
        Assert.Equal(-1m, await Value(Sign(Literal(-2.5m))));
        Assert.Equal(3.0, await Value(Sqrt(Literal(9.0))));
        Assert.Equal(8m, await Value(Power(Literal(2m), 3)));
        Assert.Equal(1.0, await Value(Exp(Literal(0.0))));
        Assert.Equal(0.0, await Value(Ln(Literal(1.0))));
        Assert.Equal(2.0, await Value(Log(Literal(100.0))));
        Assert.InRange(await Value(Random()), 0, 1);
    }

    [Fact]
    public async Task Time_values()
    {
        var time = Literal(Noon);
        var offset = Literal(new DateTimeOffset(Noon));

        Assert.True(await Value(Now() == CurrentTimestamp && ClockTimestamp() >= Now() && Now().Cast<DateOnly>() == CurrentDate));
        Assert.True(await Value(LocalTimestamp == Now().Cast<DateTime>("timestamp")));
        Assert.Equal(new DateTime(2026, 3, 31), await Value(DateTrunc(DatePart.Day, time)));
        Assert.Equal(new DateTimeOffset(2026, 3, 1, 0, 0, 0, TimeSpan.Zero), await Value(DateTrunc(DatePart.Month, offset)));
        Assert.Equal(new DateTime(2026, 3, 31, 12, 0, 0), await Value(
            DateBin(Interval("30 minutes"), time, new DateTime(2026, 1, 1, 0, 0, 0, DateTimeKind.Utc))));
        Assert.Equal(12m, await Value(Extract(DatePart.Hour, time)));
        Assert.Equal(15m, await Value(Extract(DatePart.Minute, offset)));
        Assert.Equal(2026m, await Value(Extract(DatePart.Year, Literal(new DateOnly(2026, 3, 31)))));
        Assert.Equal(30m, await Value(Extract(DatePart.Second, Literal(new TimeOnly(12, 15, 30)))));
        Assert.Equal(5400m, await Value(Extract(DatePart.Epoch, Literal(TimeSpan.FromMinutes(90)))));
        Assert.Equal("1 mon 3 days", await Value(Age(time, new DateTime(2026, 2, 28, 12, 15, 30, DateTimeKind.Utc)).Cast<string>()));
        Assert.Equal("2026-03-31", await Value(ToChar(time, "YYYY-MM-DD")));
        Assert.Equal("12:15", await Value(ToChar(offset, "HH24:MI")));
        Assert.Equal("01:30", await Value(ToChar(Literal(TimeSpan.FromMinutes(90)), "HH24:MI")));
        Assert.Equal("0012", await Value(ToChar(Literal(12), "FM0000")));
        Assert.Equal(new DateOnly(2026, 3, 31), await Value(ToDate("31.03.2026", "DD.MM.YYYY")));
        Assert.Equal(new DateTime(2026, 3, 31, 12, 15, 0), await Value(ToTimestamp("2026-03-31 12:15", "YYYY-MM-DD HH24:MI")));
        Assert.Equal(DateTime.UnixEpoch.AddDays(1), await Value(ToTimestamp(Literal(86400.0))));
        Assert.Equal(new DateOnly(2026, 3, 31), await Value(MakeDate(2026, 3, 31)));
    }

    [Theory]
    [MemberData(nameof(DateParts))]
    public async Task Every_date_part_is_extracted(DatePart part) => Assert.True(await Value(Extract(part, Literal(Noon))) > 0);

    public static TheoryData<DatePart> DateParts => [.. Enum.GetValues<DatePart>()];

    [Fact]
    public async Task Array_values()
    {
        var letters = Literal(new[] { "a", "b" });

        Assert.Equal<IEnumerable<int>>([1, 2], await Value(ArrayOf(Literal(1), 2)));
        Assert.Equal(["paper", "toner"], await Value(ArrayOf(Select(i.Sku).From(i).Where(i.OrderId == 11).OrderBy(i.Sku))));
        Assert.Equal(2, await Value(Cardinality(letters)));
        Assert.Equal(2, await Value(ArrayPosition(letters, "b")));
        Assert.Equal(["a", "b", "c"], await Value(ArrayAppend(letters, "c")));
        Assert.Equal(["c", "a", "b"], await Value(ArrayPrepend("c", letters)));
        Assert.Equal(["b"], await Value(ArrayRemove(letters, "a")));
        Assert.Equal(["x", "b"], await Value(ArrayReplace(letters, "a", "x")));
        Assert.Equal("a-b", await Value(ArrayToString(letters, "-")));
        Assert.Equal(["a", "b"], await Value(StringToArray("a-b", "-")));
    }

    [Fact]
    public async Task Json_values()
    {
        var json = Literal(new Jsonb("""{"a": 1, "b": null, "c": [1, 2]}"""));

        Assert.Equal(["""{"id": 1, "it's": "Ada"}"""], await Rows<string>(
            Select(JsonbBuildObject(("id", c.Id), ("it's", c.Name)).Cast<string>()).From(c).Where(c.Id == 1)));
        Assert.Equal("""[1, "a", true]""", await Json(JsonbBuildArray(Literal(1), Literal("a"), Literal(true))));
        Assert.Equal("[1, 2]", await Json(ToJsonb(Literal(new[] { 1, 2 }))));
        Assert.Equal("\"it's\"", await Json(ToJsonb(Literal("it's"))));
        Assert.Equal("5", await Json(ToJsonb(Literal(5))));
        Assert.Equal("""{"a": "x", "b": null, "c": [1, 2]}""", await Json(JsonbSet(json, new[] { "a" }, ToJsonb(Literal("x")))));
        Assert.Equal("""{"a": 5, "b": null, "c": [1, 2]}""", await Json(JsonbSet(json, new[] { "a" }, new Jsonb("5"))));
        Assert.Equal("""{"a": 1, "c": [1, 2]}""", await Json(JsonbStripNulls(json)));
        Assert.Equal("array", await Value(JsonbTypeof(json.Get("c"))));
        Assert.Equal(2, await Value(JsonbArrayLength(json.Get("c"))));
        Assert.Equal("2", await Json(JsonbPathQueryFirst(json, "$.c[*] ? (@ > 1)")));
    }

    [Fact]
    public async Task Full_text_search()
    {
        var text = Literal("The quick brown foxes jumped");
        var document = ToTsVector("english", text);

        Assert.True(await Value(document.Matches(ToTsQuery("english", "fox & !cat"))));
        Assert.True(await Value(document.Matches(PlainToTsQuery("english", "fox jump"))));
        Assert.True(await Value(document.Matches(PhraseToTsQuery("english", "brown fox"))));
        Assert.False(await Value(document.Matches(PhraseToTsQuery("english", "fox brown"))));
        Assert.True(await Value(document.Matches(WebSearchToTsQuery("english", "\"brown fox\" -cat"))));
        Assert.True(await Value(TsRank(document, PlainToTsQuery("english", "fox"))) > 0);
        Assert.Equal("The quick brown <b>foxes</b> jumped", await Value(TsHeadline("english", text, PlainToTsQuery("english", "fox"))));
        Assert.Equal([1], await ClientsWhere(
            ToTsVector("simple", c.Name).Matches(PlainToTsQuery("simple", Param<string>("Name"))), new { Name = "ada" }));
    }

    [Fact]
    public async Task Rows_of_functions()
    {
        var json = Literal(new Jsonb("""[{"id": 1, "sku": "pen"}, {"id": 2, "sku": "ink"}]"""));
        var letters = Literal(new Jsonb("""{"a": "x", "b": "y"}"""));
        var start = new DateTime(2026, 1, 1, 0, 0, 0, DateTimeKind.Utc);

        Assert.Equal([1, 2, 3], await RowsOf(GenerateSeries(1, 3)));
        Assert.Equal([1, 3], await RowsOf(GenerateSeries(1, 4, 2)));
        Assert.Equal([start, start.AddMonths(1)], await RowsOf(GenerateSeries(start, start.AddMonths(1), Interval("1 month"))));
        Assert.Equal(["a", "b"], await RowsOf(StringToTable("a-b", "-")));
        var match = RegexpMatches("a1b2", "([a-z])([0-9])", "g").As("match", Groups => new { Groups });
        Assert.Equal([("a", "1"), ("b", "2")], await Rows<(string, string)>(
            Select(match.Columns.Groups.At(1), match.Columns.Groups.At(2)).From(match)));
        Assert.Equal(["a", "b"], await RowsOf(JsonbObjectKeys(letters)));
        Assert.Equal(["pen", "ink"], await RowsOf(JsonbArrayElementsText(new Jsonb("""["pen", "ink"]"""))));

        var element = JsonbArrayElements(json).As("element", Item => new { Item });
        Assert.Equal(["pen", "ink"], await Rows<string>(Select(element.Columns.Item.GetText("sku")).From(element)));
        var member = JsonbEach(letters).As("member", (Key, Value) => new { Key, Value });
        Assert.Equal([("a", "\"x\"")], await Rows<(string, string)>(
            Select(member.Columns.Key, member.Columns.Value.Cast<string>()).From(member).OrderBy(member.Columns.Key).Limit(1)));
        var text = JsonbEachText(letters).As("member", (Key, Value) => new { Key, Value });
        Assert.Equal([("a", "x"), ("b", "y")], await Rows<(string, string)>(Select(text.All).From(text)));
        var line = JsonbToRecordset<(int, string)>(json).As("line", (Id, Sku) => new { Id, Sku });
        Assert.Equal([(1, "pen"), (2, "ink")], await Rows<(int, string)>(Select(line.Columns.Id, line.Columns.Sku).From(line)));
    }

    [Fact]
    public async Task Rows_of_a_function_read_the_tables_before_it()
    {
        var tag = Unnest(c.Tags).WithOrdinality().As("tag", (Tag, Number) => new { Tag, Number });

        Assert.Equal([("early", 1L, "Bruno"), ("early", 2L, "Ada"), ("gold", 1L, "Ada")], await Rows<(string, long, string)>(
            Select(tag.Columns.Tag, tag.Columns.Number, c.Name).From(c, tag).OrderBy(tag.Columns.Tag, tag.Columns.Number)));
    }

    [Fact]
    public void Every_column_of_a_function_is_named_once()
    {
        var numbers = Unnest(Literal(new[] { 1 }), Literal(new[] { 2 }));

        Assert.Throws<DesignError>(() => numbers.As("n", (First, Second) => new { First }));
        Assert.Throws<DesignError>(() => numbers.As("n", (First, Second) => new { Second, First }));
        Assert.Throws<DesignError>(() => numbers.As("n", (First, Second) => "First, Second"));
    }

    private async Task<IReadOnlyList<T>> RowsOf<T>(RowSource<T> source)
    {
        var rows = source.As("source", Item => new { Item });
        return await Value(ArrayOf(Select(rows.Columns.Item).From(rows)));
    }
}
