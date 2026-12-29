using NoesisVision.TechToolkit.Persistence.PostgreSql;
using NoesisVision.TechToolkit.Persistence.Tests.PostgreSql.Support;
using NoesisVision.TechToolkit.Persistence.Tests.Support;
using static NoesisVision.TechToolkit.Persistence.PostgreSql.Sql;

namespace NoesisVision.TechToolkit.Persistence.Tests.PostgreSql;

public sealed class WithTests(Postgres postgres) : SqlTests(postgres)
{
    [Fact]
    public async Task A_query_reads_the_queries_of_with()
    {
        var placed = Cte("placed", Select(new { o.Id, o.ClientId }).From(o).Where(o.Status == "placed"));
        var counted = Cte("counted", Select(new { placed.Columns.ClientId, Orders = Count() }).From(placed).GroupBy(placed.Columns.ClientId));

        Assert.Equal(
            [("Ada", 2)],
            await Rows<(string, long)>(With([placed, counted], Select(c.Name, counted.Columns.Orders)
                .From(counted)
                .Join(c).On(c.Id == counted.Columns.ClientId))));
        Assert.Equal(2, (await Rows<int>(With([placed], Select(placed.All).From(placed)))).Count);
        Assert.Equal([10, 11], await Rows<int>(With([placed], Select(new { placed.Columns.Id }).From(placed).OrderBy(row => row.Id))));
        Assert.Equal([1], await Rows<int>(With([placed], Select(Distinct, placed.Columns.ClientId).From(placed))));
        Assert.Equal([1], await Rows<int>(With([placed], Select(Distinct, new { placed.Columns.ClientId }).From(placed))));
        Assert.Equal(2, (await Rows<int>(With([placed], Select(Distinct, placed.All).From(placed)))).Count);
        Assert.Equal([1], await Rows<int>(With([placed], Select(1))));
        Assert.Equal(["one"], await Rows<string>(With([placed], Select("one"))));
    }

    [Fact]
    public async Task Both_sides_of_a_union_read_the_queries_of_with()
    {
        var placed = Cte("placed", Select(new { o.Id }).From(o).Where(o.Status == "placed"));

        Assert.Equal([10, 11, 11, 12], await Rows<int>(With([placed], Select(new { placed.Columns.Id }).From(placed)
            .UnionAll(Select(new { Id = placed.Columns.Id + 1 }).From(placed))
            .OrderBy(row => row.Id))));
    }

    [Fact]
    public async Task A_query_of_with_is_joined_twice()
    {
        var clients = Cte("everyone", Select(new { c.Id, c.Name, c.ReferredBy }).From(c));
        var referrers = clients.As("referrer");

        Assert.Equal(
            [("Bruno", "Ada"), ("Celia", "Bruno")],
            await Rows<(string, string)>(With([clients], Select(clients.Columns.Name, referrers.Columns.Name)
                .From(clients)
                .Join(referrers).On(referrers.Columns.Id == clients.Columns.ReferredBy)
                .OrderBy(clients.Columns.Id))));
        Assert.Equal(3, (await Rows<int>(With([clients], Select(referrers.All).From(referrers)))).Count);
    }

    [Fact]
    public async Task A_query_of_with_is_materialized_or_not()
    {
        var orders = Cte("some_orders", Select(new { o.Id }).From(o));

        Assert.Equal([4], await Rows<long>(With([orders.Materialized()], Select(Count()).From(orders))));
        Assert.Equal([4], await Rows<long>(With([orders.NotMaterialized()], Select(Count()).From(orders))));
        Assert.Contains("some_orders as materialized (", With([orders.Materialized()], Select(1)).Text);
        Assert.Contains("some_orders as not materialized (", With([orders.NotMaterialized()], Select(1)).Text);
    }

    [Fact]
    public async Task A_recursive_query_reads_a_tree()
    {
        var tree = Cte("tree", Select(new { c.Id, c.Name, Depth = Literal(1) }).From(c).Where(c.ReferredBy.IsNull()))
            .UnionAll(tree => Select(new { c.Id, c.Name, Depth = tree.Columns.Depth + 1 })
                .From(c)
                .Join(tree).On(c.ReferredBy == tree.Columns.Id));

        Assert.Equal(
            [("Ada", 1), ("Bruno", 2), ("Celia", 3)],
            await Rows<(string, int)>(WithRecursive([tree], Select(tree.Columns.Name, tree.Columns.Depth).From(tree).OrderBy(tree.Columns.Depth))));
        Assert.Equal(3, (await Rows<int>(WithRecursive([tree], Select(tree.All).From(tree)))).Count);
    }

    [Fact]
    public async Task A_recursive_query_that_drops_known_rows_ends()
    {
        var numbers = Cte("numbers", Select(new { Number = Literal(0) })).Union(numbers => Select(new { Number = (numbers.Columns.Number + 1) % 3 }).From(numbers));
        var orders = Cte("some_orders", Select(new { o.Id }).From(o));

        Assert.Equal([0, 1, 2], await Rows<int>(WithRecursive([numbers, orders], Select(numbers.Columns.Number).From(numbers).OrderBy(numbers.Columns.Number))));
    }

    [Fact]
    public void A_recursive_query_returns_the_columns_it_starts_with() => Assert.Throws<DesignError>(() =>
        Cte("tree", Select(new { c.Id }).From(c)).UnionAll(tree => Select(new { c.Name }).From(c)));

    [Fact]
    public async Task An_aggregate_is_written_together_with_its_children() => await RolledBack(async transaction =>
    {
        var order = Params<OrderChange>();
        var changed = ArrayParams<ItemRow>("ChangedItems");
        var added = ArrayParams<ItemRow>("AddedItems");
        var changedItem = Unnest(changed.Of(row => row.Sku), changed.Of(row => row.Price)).As("item", (Sku, Price) => new { Sku, Price });
        var addedItem = Unnest(added.Of(row => row.Sku), added.Of(row => row.Price)).As("item", (Sku, Price) => new { Sku, Price });

        var root = Cte("root", Update(o)
            .Set(o.PlacedOn, order.Of(row => row.PlacedOn))
            .Set(o.Version, order.Of(row => row.Version))
            .Where(o.Id == order.Of(row => row.Id) && o.Version == order.Of(row => row.Version) - 1)
            .Returning(new { o.Id }));
        var removedItems = Cte("removed_items", DeleteFrom(i)
            .Using(root)
            .Where(i.OrderId == root.Columns.Id && i.Sku == Any(Param<string[]>("RemovedItemsSku"))));
        var changedItems = Cte("changed_items", Update(i)
            .Set(i.Price, changedItem.Columns.Price)
            .From(root, changedItem)
            .Where(i.OrderId == root.Columns.Id && i.Sku == changedItem.Columns.Sku));
        var addedItems = Cte("added_items", InsertInto(i, i.OrderId, i.Sku, i.Price, i.Quantity)
            .Select(Select(root.Columns.Id, addedItem.Columns.Sku, addedItem.Columns.Price, Literal(1)).From(root, addedItem)));
        var save = With([root, removedItems, changedItems, addedItems], Select(Count().Cast<int>()).From(root));
        var parameters = new
        {
            Id = 11,
            PlacedOn = (DateTime?)null,
            Version = 4,
            RemovedItemsSku = new[] { "toner" },
            ChangedItemsSku = new[] { "paper" },
            ChangedItemsPrice = new[] { 11m },
            AddedItemsSku = new[] { "ink", "clip" },
            AddedItemsPrice = new[] { 1m, 2m },
        };

        Assert.Equal([1], await transaction.Rows<int>(save, parameters));
        Assert.Equal(
            [("clip", 2m), ("ink", 1m), ("paper", 11m)],
            await transaction.Rows<(string, decimal)>(Select(i.Sku, i.Price).From(i).Where(i.OrderId == 11).OrderBy(i.Sku)));
        Assert.Equal([0], await transaction.Rows<int>(save, parameters));
    });

    [Fact]
    public void A_with_without_a_query_is_a_design_error() => Assert.Throws<DesignError>(() => With([], Select(1)));

    [Fact]
    public async Task A_change_of_with_can_return_rows() => await RolledBack(async transaction =>
    {
        var empty = Cte("empty", Select(new { s.Sku }).From(s).Where(s.Quantity == 0));
        var stock = new Stock().As("stored");

        Assert.Single(await transaction.Rows<string>(With([empty], DeleteFrom(stock).Using(empty).Where(stock.Sku == empty.Columns.Sku).Returning(stock.Sku))));
    });

    [Fact]
    public async Task A_change_reads_the_queries_of_with() => await RolledBack(async transaction =>
    {
        var empty = Cte("empty", Select(new { s.Sku }).From(s).Where(s.Quantity == 0));
        var stock = new Stock().As("stored");

        Assert.Equal(1, await transaction.Run(With([empty], Update(stock).Set(stock.Quantity, 1).From(empty).Where(stock.Sku == empty.Columns.Sku))));
        Assert.Equal(0, await transaction.Run(With([empty], DeleteFrom(stock).Using(empty).Where(stock.Sku == empty.Columns.Sku))));
        Assert.Equal(3, await transaction.Run(With([empty], InsertInto(stock, stock.Sku).Select(Select(s.Sku.Concat("-new")).From(s)))));
        Assert.Equal(1, await transaction.Run(With([empty], InsertInto(new Defaults()).DefaultValues())));
        Assert.Equal(0, await transaction.Run(
            With([empty], MergeInto(stock).Using(empty).On(stock.Sku == empty.Columns.Sku).WhenMatched().ThenDelete())));
    });

    private sealed record OrderChange(int Id, DateTime? PlacedOn, int Version);

    private sealed record ItemRow(string Sku, decimal? Price);
}
