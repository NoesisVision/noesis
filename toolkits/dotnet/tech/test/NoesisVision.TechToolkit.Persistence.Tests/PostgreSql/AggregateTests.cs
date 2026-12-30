using NoesisVision.TechToolkit.Persistence.PostgreSql;
using NoesisVision.TechToolkit.Persistence.Tests.PostgreSql.Support;
using NoesisVision.TechToolkit.Persistence.Tests.Support;
using static NoesisVision.TechToolkit.Persistence.PostgreSql.Sql;

namespace NoesisVision.TechToolkit.Persistence.Tests.PostgreSql;

public sealed class AggregateTests(Postgres postgres) : SqlTests(postgres)
{
    [Fact]
    public async Task Rows_are_counted()
    {
        Assert.Equal([(4L, 3L, 2L)], await Rows<(long, long, long)>(Select(Count(), Count(o.Total), Count(Distinct, o.ClientId)).From(o)));
        Assert.Equal([2L], await Rows<long>(Select(Count().FilterWhere(o.Status == "placed")).From(o)));
    }

    [Fact]
    public async Task Numbers_are_summed_up()
    {
        Assert.Equal(425.75m, await OfOrders(Sum(o.Total)));
        Assert.Equal(7L, await OfOrders(Sum(o.Version)));
        Assert.Equal(7L, await OfOrders(Sum(o.Version.Cast<short>())));
        Assert.Equal(7m, await OfOrders(Sum(o.Version.Cast<long>())));
        Assert.Equal(8.5, await OfOrders(Sum(o.Weight)));
        Assert.Equal(TimeSpan.FromMinutes(7), await OfOrders(Sum(o.Version * Interval("1 minute"))));
        Assert.Equal(1.75m, await OfOrders(Avg(o.Version)));
        Assert.Equal(87.625m, await OfOrders(Avg(o.Total).FilterWhere(o.Id.In(10, 12))));
        Assert.Equal(2.125, await OfOrders(Avg(o.Weight)));
        Assert.Equal(2.125, await OfOrders(Avg(o.Weight.Cast<float>())));
        Assert.Equal(TimeSpan.FromMinutes(1.75), await OfOrders(Avg(o.Version * Interval("1 minute"))));
        Assert.Equal(75.25m, await OfOrders(Min(o.Total)));
        Assert.Equal("placed", await OfOrders(Max(o.Status)));
        Assert.Equal(17.5m, await OfOrders(Round(Stddev(o.Total).FilterWhere(o.Id.In(10, 12)), 1)));
        Assert.Equal(306.3m, await OfOrders(Round(Variance(o.Total).FilterWhere(o.Id.In(10, 12)), 1)));
    }

    [Fact]
    public async Task Conditions_are_combined()
    {
        Assert.False(await OfOrders(BoolAnd(o.Status == "placed")));
        Assert.True(await OfOrders(BoolOr(o.Status == "placed")));
    }

    [Fact]
    public async Task Values_are_collected()
    {
        Assert.Equal("placed;placed;paid;draft", await OfOrders(StringAgg(o.Status, ";").OrderBy(o.Id)));
        Assert.Equal("draft;paid;placed", await OfOrders(StringAgg(Distinct, o.Status, ";").OrderBy(o.Status)));
        Assert.Equal<IEnumerable<int>>([13, 12, 11, 10], await OfOrders(ArrayAgg(o.Id).OrderBy(o.Id.Desc())));
        Assert.Equal<IEnumerable<int>>([1, 2], await OfOrders(ArrayAgg(Distinct, o.ClientId)));
        Assert.Equal("[13, 12]", await OfOrders(JsonbAgg(o.Id).FilterWhere(o.Id > 11).OrderBy(o.Id.Desc()).Cast<string>()));
        Assert.Equal("""{"10": "placed", "12": "paid"}""", await OfOrders(
            JsonbObjectAgg(o.Id.Cast<string>(), o.Status).FilterWhere(o.Id.In(10, 12)).Cast<string>()));
    }

    [Fact]
    public async Task A_text_constant_is_aggregated_as_text()
    {
        var x = Literal("x");
        var byId = OrderBy(o.Id);

        Assert.Equal<IEnumerable<string>>(["x", "x", "x", "x"], await OfOrders(ArrayAgg(x)));
        Assert.Equal<IEnumerable<string>>(["x"], await OfOrders(ArrayAgg(Distinct, x)));
        Assert.Equal("""["x", "x", "x", "x"]""", await OfOrders(JsonbAgg(x).Cast<string>()));
        Assert.Equal("""{"k": "x"}""", await OfOrders(JsonbObjectAgg("k", x).Cast<string>()));
        Assert.Equal("x", await OfOrders(Max(x)));
        await InOrder(["x", "x", "x", "x"], FirstValue(x).Over(byId));
        await InOrder(["x", "x", "x", "x"], LastValue(x).Over(byId));
        await InOrder([null!, "x", "x", "x"], NthValue(x, 2).Over(byId));
        await InOrder([null!, "x", "x", "x"], Lag(x).Over(byId));
        await InOrder([null!, null!, "x", "x"], Lag(x, 2).Over(byId));
        await InOrder(["none", "x", "x", "x"], Lag(x, 1, "none").Over(byId));
        await InOrder(["x", "x", "x", null!], Lead(x).Over(byId));
        await InOrder(["x", "x", null!, null!], Lead(x, 2).Over(byId));
        await InOrder(["x", "x", "x", "none"], Lead(x, 1, "none").Over(byId));
    }

    [Fact]
    public async Task Sorted_values_are_aggregated()
    {
        Assert.Equal(2.0, await OfOrders(PercentileCont(0.5).WithinGroup(o.Weight)));
        Assert.Equal(1.5, await OfOrders(PercentileDisc<double>(0.5).WithinGroup(o.Weight)));
        Assert.Equal("placed", await OfOrders(Mode<string>().WithinGroup(o.Status.Asc())));
    }

    [Fact]
    public async Task Rows_are_numbered_in_a_window()
    {
        var byClient = PartitionBy(o.ClientId).OrderBy(o.Id);

        await InOrder([1L, 2L, 1L, 2L], RowNumber().Over(byClient));
        await InOrder([1L, 2L, 3L, 4L], RowNumber().Over(OrderBy(o.Id)));
        await InOrder([1L, 1L, 3L, 3L], Rank().Over(OrderBy(o.ClientId)));
        await InOrder([1L, 1L, 2L, 2L], DenseRank().Over(OrderBy(o.ClientId)));
        await InOrder([0, 0, 2.0 / 3, 2.0 / 3], PercentRank().Over(OrderBy(o.ClientId)));
        await InOrder([0.5, 0.5, 1, 1], CumeDist().Over(OrderBy(o.ClientId)));
        await InOrder([1, 1, 2, 2], Ntile(2).Over(OrderBy(o.Id)));
        Assert.Equal(4, (await Rows<long>(Select(RowNumber().Over()).From(o))).Count);
    }

    [Fact]
    public async Task Other_rows_of_a_window_are_read()
    {
        var sorted = OrderBy(o.Id);
        var all = OrderBy(o.Id).RowsBetween(UnboundedPreceding, UnboundedFollowing);

        await InOrder([-1, 10, 11, 12], Lag(o.Id, 1, -1).Over(sorted));
        await InOrder([-1, -1, 10, 11], Coalesce(Lag(o.Id, 2).Over(sorted), -1));
        await InOrder([-1, 10, 11, 12], Coalesce(Lag(o.Id).Over(sorted), -1));
        await InOrder([11, 12, 13, -1], Lead(o.Id, 1, -1).Over(sorted));
        await InOrder([12, 13, -1, -1], Coalesce(Lead(o.Id, 2).Over(sorted), -1));
        await InOrder([11, 12, 13, -1], Coalesce(Lead(o.Id).Over(sorted), -1));
        await InOrder([10, 10, 10, 10], FirstValue(o.Id).Over(all));
        await InOrder([13, 13, 13, 13], LastValue(o.Id).Over(all));
        await InOrder([11, 11, 11, 11], NthValue(o.Id, 2).Over(all));
    }

    [Fact]
    public async Task Aggregates_run_over_the_frame_of_a_window()
    {
        await InOrder([4L, 4L, 4L, 4L], Count().Over());
        await InOrder([2L, 2L, 2L, 2L], Count().Over(PartitionBy(o.ClientId)));
        await InOrder([1L, 2L, 2L, 2L], Count().FilterWhere(o.ClientId == 1).Over(OrderBy(o.Id)));
        await InOrder([21L, 33L, 36L, 25L], Sum(o.Id).Over(OrderBy(o.Id).RowsBetween(Preceding(1), Following(1))));
        await InOrder([46L, 36L, 25L, 13L], Sum(o.Id).Over(OrderBy(o.Id).RowsBetween(CurrentRow, UnboundedFollowing)));
        await InOrder([2L, 2L, 4L, 4L], Count().Over(OrderBy(o.ClientId).GroupsBetween(Preceding(1), CurrentRow)));
        await InOrder([2L, 2L, 2L, 2L], Count().Over(OrderBy(o.ClientId).RangeBetween(CurrentRow, CurrentRow)));
        await InOrder([1L, 2L, 2L, 1L], Count().Over(OrderBy(o.PlacedOn).RangeBetween(Preceding(TimeSpan.FromDays(7)), Following(Interval("7 days")))));
    }

    [Fact]
    public async Task Functions_share_a_named_window()
    {
        var w = Window("w", PartitionBy(o.ClientId).OrderBy(o.Id));
        var all = Window("everything", OrderBy(o.Id));

        Assert.Equal([(1L, 1L, 1L), (2L, 2L, 2L), (1L, 1L, 3L), (2L, 2L, 4L)], await Rows<(long, long, long)>(
            Select(RowNumber().Over(w), Count().Over(w), RowNumber().Over(all)).From(o).Window(w, all).OrderBy(o.Id)));
    }

    [Fact]
    public async Task An_aggregate_of_a_query_in_from_is_a_column()
    {
        var totals = Select(new { o.ClientId, Total = Sum(o.Total) }).From(o).GroupBy(o.ClientId).As("totals");

        Assert.Equal([350.50m], await Rows<decimal>(Select(Max(totals.Columns.Total)).From(totals)));
        Assert.Throws<DesignError>(() => totals.Columns.Total.Over());
    }

    private async Task<T> OfOrders<T>(SqlExpression<T> aggregate) => await Value(Scalar(Select(aggregate).From(o)));

    private async Task InOrder<T>(T[] expected, SqlExpression<T> function) =>
        Assert.Equal<IEnumerable<T>>(expected, await Rows<T>(Select(function).From(o).OrderBy(o.Id)));
}
