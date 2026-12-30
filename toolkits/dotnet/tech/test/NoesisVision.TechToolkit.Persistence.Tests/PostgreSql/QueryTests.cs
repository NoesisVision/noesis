using NoesisVision.TechToolkit.Persistence.Dapper;
using NoesisVision.TechToolkit.Persistence.PostgreSql;
using NoesisVision.TechToolkit.Persistence.Tests.PostgreSql.Support;
using NoesisVision.TechToolkit.Persistence.Tests.Support;
using Npgsql;
using static NoesisVision.TechToolkit.Persistence.PostgreSql.Sql;

namespace NoesisVision.TechToolkit.Persistence.Tests.PostgreSql;

public sealed class QueryTests(Postgres postgres) : SqlTests(postgres)
{
    private static readonly DateTime January = new(2026, 1, 31, 0, 0, 0, DateTimeKind.Utc);

    [Fact]
    public void A_statement_reads_as_the_SQL_it_writes()
    {
        var statement = Select(new { o.Id, o.PlacedOn, Lines = Count() })
            .From(o)
            .LeftJoin(i).On(i.OrderId == o.Id)
            .Where(o.ClientId == Param<int>("ClientId") && (o.Total > 50 || o.Total.IsNull()))
            .GroupBy(o.Id)
            .Having(Count() >= 1)
            .OrderBy(o.PlacedOn.Desc().NullsLast())
            .Limit(10)
            .Offset(20);

        Assert.Equal(
            """
            select o.id, o.placed_on as PlacedOn, count(*) as Lines
            from shop.orders as o
            left join shop.order_items as i on i.order_id = o.id
            where o.client_id = @ClientId and (o.total > 50 or o.total is null)
            group by o.id
            having count(*) >= 1
            order by o.placed_on desc nulls last
            limit 10
            offset 20
            """,
            statement.Text);
    }

    [Fact]
    public async Task A_query_has_every_clause_in_the_order_of_SQL()
    {
        var statement = Select(new { c.Name, Orders = Count(), Total = Sum(o.Total) })
            .From(c)
            .Join(o).On(o.ClientId == c.Id)
            .Where(o.Status != "draft")
            .GroupBy(c.Id, c.Name)
            .Having(Count() >= Param<long>("AtLeast"))
            .OrderBy(Sum(o.Total).Desc())
            .Limit(5)
            .Offset(0);

        Assert.Equal(
            [new ClientTotal("Ada", 2, 350.50m), new ClientTotal("Bruno", 1, 75.25m)],
            await Rows<ClientTotal>(statement, new { AtLeast = 1L }));
    }

    [Fact]
    public async Task Columns_are_selected_by_table_by_name_and_as_a_row()
    {
        Assert.Equal((1, "Ada"), Assert.Single(await Rows<(int, string)>(Select(c.Id, c.Name).From(c).Where(c.Id == 1))));
        Assert.Equal("paper", Assert.Single(await Rows<Item>(Select(i.All).From(i).Where(i.OrderId == 10))).Sku);
        Assert.Equal((10, "paper"), Assert.Single(await Rows<(int, string)>(Select(o.Id, i.Sku, i.All).From(o, i)
            .Where(i.OrderId == o.Id && o.Id == 10))));
        Assert.Equal([1], await Rows<int>(Select(1)));
        Assert.Equal(["it's"], await Rows<string>(Select("it's")));
    }

    [Fact]
    public async Task A_table_without_an_alias_qualifies_its_columns_with_its_name()
    {
        var clients = new Clients();

        Assert.Equal(["Ada"], await Rows<string>(Select(clients.Name).From(clients).Where(clients.Id == 1)));
    }

    [Fact]
    public async Task Distinct_drops_equal_rows()
    {
        Assert.Equal(["draft", "paid", "placed"], await Rows<string>(Select(Distinct, o.Status).From(o).OrderBy(o.Status)));
        Assert.Equal(["draft", "paid", "placed"], await Rows<string>(Select(Distinct, new { o.Status }).From(o).OrderBy(row => row.Status)));
        Assert.Equal(2, (await Rows<Item>(Select(Distinct, i.All).From(i).Where(i.OrderId == 11))).Count);
    }

    [Fact]
    public async Task Distinct_on_keeps_the_first_row_of_each_key()
    {
        var latest = Select(DistinctOn(o.ClientId), o.ClientId, o.Id).From(o).OrderBy(o.ClientId, o.PlacedOn.Desc().NullsLast());

        Assert.Equal([(1, 11), (2, 12)], await Rows<(int, int)>(latest));
    }

    [Fact]
    public async Task Tables_are_joined()
    {
        Assert.Equal(5, (await Rows<int>(Select(c.Id).From(c).LeftJoin(o).On(o.ClientId == c.Id))).Count);
        Assert.Equal(4, (await Rows<int>(Select(o.Id).From(c).Join(o).On(o.ClientId == c.Id))).Count);
        Assert.Equal(5, (await Rows<int>(Select(c.Id).From(o).RightJoin(c).On(o.ClientId == c.Id))).Count);
        Assert.Equal(5, (await Rows<int?>(Select(o.Id).From(o).FullJoin(c).On(o.ClientId == c.Id))).Count);
        Assert.Equal(12, (await Rows<int>(Select(c.Id).From(c).CrossJoin(o))).Count);
    }

    [Fact]
    public async Task Tables_are_joined_using_columns_of_the_same_name()
    {
        var other = new OrderItems().As("other");

        Assert.Equal(
            ["paper", "pen", "toner"],
            await Rows<string>(Select(i.Sku).From(i).Join(other).Using(i.OrderId, i.Sku).Where(i.OrderId != 10).OrderBy(i.Sku)));
    }

    [Fact]
    public async Task A_table_is_joined_with_itself()
    {
        var referrer = new Clients().As("referrer");

        Assert.Equal(
            [("Bruno", "Ada"), ("Celia", "Bruno")],
            await Rows<(string, string)>(Select(c.Name, referrer.Name).From(c).Join(referrer).On(referrer.Id == c.ReferredBy).OrderBy(c.Id)));
    }

    [Fact]
    public async Task A_query_is_read_as_a_table()
    {
        var totals = Select(new { i.OrderId, Total = Sum(i.Price * i.Quantity) }).From(i).GroupBy(i.OrderId).As("totals");

        Assert.Equal(
            [(11, 250.50m), (10, 100m)],
            await Rows<(int, decimal)>(Select(o.Id, totals.Columns.Total)
                .From(o)
                .Join(totals).On(totals.Columns.OrderId == o.Id)
                .Where(totals.Columns.Total >= 100)
                .OrderBy(totals.Columns.Total.Desc())));
        Assert.Equal(3, (await Rows<int>(Select(totals.All).From(totals))).Count);
    }

    [Fact]
    public async Task A_lateral_query_reads_the_tables_before_it()
    {
        var latest = Select(new { o.Id }).From(o).Where(o.ClientId == c.Id).OrderBy(o.PlacedOn.Desc().NullsLast()).Limit(1).As("latest");

        Assert.Equal(
            [(1, 11), (2, 12), (3, null)],
            await Rows<(int, int?)>(Select(c.Id, latest.Columns.Id).From(c).LeftJoin(Lateral(latest)).On(true).OrderBy(c.Id)));
    }

    [Fact]
    public async Task Rows_are_sorted()
    {
        Assert.Equal([10, 11, 12, 13], await Rows<int>(Select(o.Id).From(o).OrderBy(o.Id.Asc())));
        Assert.Equal([13, 12, 11, 10], await Rows<int>(Select(o.Id).From(o).OrderBy(o.PlacedOn.Desc())));
        Assert.Equal([13, 10, 11, 12], await Rows<int>(Select(o.Id).From(o).OrderBy(o.PlacedOn.Asc().NullsFirst())));
        Assert.Equal([11, 10, 13, 12], await Rows<int>(Select(o.Id).From(o).OrderBy(o.ClientId, o.Id.Desc())));
        Assert.Equal([13, 12, 11, 10], await Rows<int>(Select(o.Id).From(o).OrderBy(Position(1).Desc())));
        Assert.Equal([10, 11, 12, 13], await Rows<int>(Select(o.Id).From(o).OrderBy(Position(1).Asc())));
        Assert.Equal([11, 10, 12], await Rows<int>(
            Select(new { i.OrderId, Total = Sum(i.Price * i.Quantity) }).From(i).GroupBy(i.OrderId).OrderBy(row => row.Total.Desc(), row => row.OrderId)));
    }

    [Fact]
    public async Task Rows_with_named_columns_are_sorted_by_these_columns_alone()
    {
        var emails = Select(new { c.Id, Name = c.Email }).From(c);

        Assert.Equal([2, 1, 3], await Rows<int>(emails.OrderBy(row => row.Name.Asc().NullsFirst())));
        Assert.Equal([1, 3, 2], await Rows<int>(emails.OrderBy(row => row.Name, _ => c.Id.Desc())));
        Assert.Equal([3, 2, 1], await Rows<int>(emails.OrderBy(_ => Lower(c.Name).Desc())));
        Assert.Equal([1, 2, 3], await Rows<int>(emails.OrderBy(_ => Position(1))));
        Assert.Throws<DesignError>(() => emails.OrderBy(row => Lower(row.Name)));
        Assert.Throws<DesignError>(() => emails.OrderBy(row => row.Name.Concat("x").Desc()));
    }

    [Fact]
    public void Named_columns_hold_only_expressions() => Assert.Throws<DesignError>(() => Select(new { o.Id, Count = 1 }));

    [Fact]
    public async Task A_page_of_rows_is_read()
    {
        var sorted = Select(o.Id).From(o).OrderBy(o.Id);

        Assert.Equal([10, 11], await Rows<int>(sorted.Limit(2)));
        Assert.Equal([11, 12], await Rows<int>(sorted.Limit(2).Offset(1)));
        Assert.Equal([13], await Rows<int>(sorted.Offset(3)));
        Assert.Equal([12], await Rows<int>(sorted.Limit(Param<int>("Size")).Offset(Param<int>("Skip")), new { Size = 1, Skip = 2 }));
        Assert.Equal([12], await Rows<int>(sorted.Limit(Param<long>("Size")).Offset(Param<long>("Skip")), new { Size = 1L, Skip = 2L }));
        Assert.Equal([10, 11], await Rows<int>(Select(o.Id).From(o).OrderBy(o.ClientId).FetchFirstWithTies(1)));
    }

    [Fact]
    public async Task The_next_page_starts_after_the_last_row()
    {
        var statement = Select(o.Id).From(o)
            .Where(Row(o.PlacedOn, o.Id) > Row(Param<DateTime>("PlacedOn"), Param<int>("Id")))
            .OrderBy(o.PlacedOn, o.Id);

        Assert.Equal([11, 12], await Rows<int>(statement, new { PlacedOn = January, Id = 0 }));
    }

    [Fact]
    public async Task Rows_are_grouped_into_subtotals()
    {
        var total = Coalesce(Sum(o.Total), 0);

        Assert.Equal(6, (await Rows<long>(Select(total).From(o).GroupBy(Rollup(o.ClientId, o.Status)))).Count);
        Assert.Equal(9, (await Rows<long>(Select(total).From(o).GroupBy(Cube(o.ClientId, o.Status)))).Count);
        Assert.Equal(
            [(1, 0), (2, 0), (null, 1)],
            await Rows<(int?, int)>(Select(o.ClientId, Grouping(o.ClientId)).From(o)
                .GroupBy(GroupingSets(o.ClientId, EmptyGroup)).OrderBy(o.ClientId)));
        Assert.Equal(5, (await Rows<int?>(Select(o.ClientId).From(o)
            .GroupBy(GroupingSets(Row(o.ClientId, o.Status), o.ClientId)))).Count);
    }

    [Fact]
    public async Task Rows_of_two_queries_are_combined()
    {
        var clients = Select(c.Id).From(c);
        var withOrders = Select(o.ClientId).From(o);

        Assert.Equal([1, 2, 3], await Rows<int>(clients.Union(withOrders).OrderBy(Position(1))));
        Assert.Equal([3, 2, 2, 2, 1, 1, 1], await Rows<int>(clients.UnionAll(withOrders).OrderBy(Position(1).Desc())));
        Assert.Equal([1, 2], await Rows<int>(clients.Intersect(withOrders).OrderBy(Position(1)).Limit(5)));
        Assert.Equal([1, 1, 2, 2], await Rows<int>(withOrders.IntersectAll(withOrders).OrderBy(Position(1))));
        Assert.Equal([3], await Rows<int>(clients.Except(withOrders)));
        Assert.Equal([1, 2], await Rows<int>(withOrders.ExceptAll(clients).OrderBy(Position(1))));
        Assert.Equal([3], await Rows<int>(clients.Union(withOrders).Except(Select(o.ClientId).From(o).OrderBy(o.Id).Limit(4))));
    }

    [Fact]
    public async Task Rows_of_two_queries_with_named_columns_are_combined()
    {
        var clients = Select(new { c.Id, Kind = Literal("client") }).From(c);
        var orders = Select(new { Id = o.ClientId + 0, Kind = Literal("order") }).From(o);
        var others = Select(new { Id = o.ClientId + 0, Kind = Literal("client") }).From(o);

        Assert.Equal([(3, "client"), (2, "order")], (await Rows<(int, string)>(
            clients.Union(orders).OrderBy(row => row.Id.Desc(), row => row.Kind.Desc()).Limit(2))));
        Assert.Equal(7, (await Rows<int>(clients.UnionAll(orders))).Count);
        Assert.Equal(2, (await Rows<int>(clients.Intersect(others))).Count);
        Assert.Equal(2, (await Rows<int>(clients.IntersectAll(others))).Count);
        Assert.Equal([3], await Rows<int>(clients.Except(others)));
        Assert.Equal([3], await Rows<int>(clients.ExceptAll(others)));
        Assert.Equal(3, (await Rows<int>(clients.Union(clients))).Count);
    }

    [Fact]
    public void Queries_with_other_columns_are_not_combined()
    {
        var error = Assert.Throws<DesignError>(() => Select(new { c.Id }).From(c).Union(Select(new { Id = c.Name }).From(c)));

        Assert.Equal("Both queries must have the same columns, but one has (Int32 Id) and the other (String Id).", error.Message);
    }

    [Fact]
    public async Task Rows_are_locked()
    {
        var order = Select(o.Id).From(o).Where(o.Id == 10);

        await RolledBack(async holder =>
        {
            Assert.Equal([10], await holder.Rows<int>(order.ForUpdate()));

            Assert.Empty(await Rows<int>(order.ForUpdate().SkipLocked()));
            Assert.Empty(await Rows<int>(order.ForNoKeyUpdate().SkipLocked()));
            Assert.Empty(await Rows<int>(order.ForShare().SkipLocked()));
            Assert.Empty(await Rows<int>(order.ForKeyShare().SkipLocked()));
            var refused = await Assert.ThrowsAsync<PostgresException>(() => Rows<int>(order.ForUpdate().NoWait()));
            Assert.Equal(PostgresErrorCodes.LockNotAvailable, refused.SqlState);
        });
    }

    [Fact]
    public async Task Rows_of_one_table_of_a_join_are_locked() => await RolledBack(async transaction =>
    {
        var orders = new Orders();

        Assert.Equal([12], await transaction.Rows<int>(
            Select(o.Id).From(o).Join(c).On(c.Id == o.ClientId).Where(o.Id == 12).ForUpdate().Of(o).SkipLocked()));
        Assert.Equal([12], await transaction.Rows<int>(Select(orders.Id).From(orders).Where(orders.Id == 12).ForUpdate().Of(orders)));
    });

    [Fact]
    public async Task Rows_of_several_tables_of_a_join_are_locked() => await RolledBack(async holder =>
    {
        var joined = Select(o.Id).From(o).Join(c).On(c.Id == o.ClientId).Join(i).On(i.OrderId == o.Id).Where(o.Id == 12);

        Assert.Equal([12], await holder.Rows<int>(joined.ForUpdate().Of(o).Of(c).SkipLocked()));

        Assert.Empty(await Rows<int>(Select(o.Id).From(o).Where(o.Id == 12).ForUpdate().SkipLocked()));
        Assert.Empty(await Rows<int>(Select(c.Id).From(c).Where(c.Id == 2).ForUpdate().SkipLocked()));
        Assert.Equal(["pen"], await Rows<string>(Select(i.Sku).From(i).Where(i.OrderId == 12).ForUpdate().SkipLocked()));
    });

    [Fact]
    public async Task Several_queries_run_in_one_round_trip()
    {
        var batch = Batch(Select(o.Id).From(o).Where(o.Id == Param<int>("Id")), Select(i.Sku).From(i).Where(i.OrderId == Param<int>("Id")));

        await RolledBack(async transaction =>
        {
            await using var results = await transaction.QueryMultipleAsync(batch, new { Id = 10 }, TestContext.Current.CancellationToken);
            Assert.Equal([10], await results.ReadAsync<int>());
            Assert.Equal(["paper"], await results.ReadAsync<string>());
        });
    }

    private sealed record ClientTotal(string Name, long Orders, decimal Total);

    private sealed record Item
    {
        public string Sku { get; init; } = "";
    }
}
