using NoesisVision.TechToolkit.Persistence.PostgreSql;
using NoesisVision.TechToolkit.Persistence.Tests.PostgreSql.Support;
using NoesisVision.TechToolkit.Persistence.Tests.Support;
using static NoesisVision.TechToolkit.Persistence.PostgreSql.Sql;

namespace NoesisVision.TechToolkit.Persistence.Tests.PostgreSql;

public sealed class ChangeTests(Postgres postgres) : SqlTests(postgres)
{
    [Fact]
    public async Task Rows_are_inserted() => await RolledBack(async transaction =>
    {
        Assert.Equal(1, await transaction.Run(
            InsertInto(s, s.Sku, s.Quantity, s.Shelf).Values(Param<string>("Sku"), Param<int>("Quantity"), Null),
            new { Sku = "i-ink", Quantity = 3 }));
        Assert.Equal(
            [("i-clip", 7), ("i-glue", 11)],
            await transaction.Rows<(string, int)>(
                InsertInto(s, s.Sku, s.Quantity)
                    .Values("i-clip", Default)
                    .Values("i-glue", Select(Max(o.Id) - 2).From(o))
                    .Returning(s.Sku, s.Quantity)));
    });

    [Fact]
    public async Task Rows_of_a_query_are_inserted() => await RolledBack(async transaction =>
    {
        Assert.Equal(["q-paper", "q-pen"], await transaction.Rows<string>(
            InsertInto(s, s.Sku, s.Quantity)
                .Select(Select(Literal("q-").Concat(i.Sku), i.Quantity).From(i).Where(i.OrderId.In(10, 12)))
                .Returning(s.Sku)));
    });

    [Fact]
    public async Task A_row_of_defaults_is_inserted() => await RolledBack(async transaction =>
    {
        var defaults = new Defaults();

        Assert.Equal(["none"], await transaction.Rows<string>(InsertInto(defaults).DefaultValues().Returning(defaults.Note)));
    });

    [Fact]
    public async Task A_conflict_changes_nothing() => await RolledBack(async transaction =>
    {
        var insert = InsertInto(s, s.Sku).Values("paper");

        Assert.Equal(0, await transaction.Run(insert.OnConflict().DoNothing()));
        Assert.Equal(0, await transaction.Run(insert.OnConflict(s.Sku).DoNothing()));
        Assert.Equal(0, await transaction.Run(insert.OnConflictOnConstraint("stock_pkey").DoNothing()));
    });

    [Fact]
    public async Task A_conflict_updates_the_stored_row() => await RolledBack(async transaction =>
    {
        var insert = InsertInto(s, s.Sku, s.Quantity).Values("toner", Param<int>("Quantity"));

        Assert.Equal([9], await transaction.Rows<int>(
            insert.OnConflict(s.Sku).DoUpdate().Set(s.Quantity, s.Quantity + Excluded(s.Quantity)).Set(s.Rank, Null).Returning(s.Quantity),
            new { Quantity = 4 }));
        Assert.Empty(await transaction.Rows<int>(
            insert.OnConflictOnConstraint("stock_pkey").DoUpdate()
                .Set(s.Quantity, Excluded(s.Quantity)).Where(s.Quantity < Excluded(s.Quantity)).Returning(s.Quantity),
            new { Quantity = 1 }));
    });

    [Fact]
    public async Task A_conflict_is_found_by_a_partial_index_of_an_expression() => await RolledBack(async transaction =>
        Assert.Equal(["a1"], await transaction.Rows<string>(
            InsertInto(s, s.Sku, s.Shelf).Values("other paper", "a1")
                .OnConflict(Lower(s.Shelf)).Where(s.Quantity > 0)
                .DoUpdate().Set(s.Shelf, Excluded(s.Shelf))
                .Returning(s.Shelf))));

    [Fact]
    public async Task Rows_are_updated() => await RolledBack(async transaction =>
    {
        Assert.Equal(1, await transaction.Run(
            Update(s).Set(s.Quantity, s.Quantity - Param<int>("Taken")).Set(s.Shelf, "B1").Set(s.Rank, Null).Where(s.Sku == "paper"),
            new { Taken = 30 }));
        Assert.Equal([("paper", 70, "B1", null)], await transaction.Rows<(string, int, string, int?)>(
            Select(s.Sku, s.Quantity, s.Shelf, s.Rank).From(s).Where(s.Sku == "paper")));
        Assert.Equal(3, await transaction.Run(Update(s).Set(s.Quantity, Default)));
    });

    [Fact]
    public async Task Rows_are_updated_from_other_tables() => await RolledBack(async transaction =>
    {
        Assert.Equal([("pen", 3)], await transaction.Rows<(string, int)>(
            Update(s).Set(s.Quantity, s.Quantity + i.Quantity)
                .From(i).Join(o).On(o.Id == i.OrderId)
                .Where(i.Sku == s.Sku && o.Status == "paid")
                .Returning(s.Sku, s.Quantity)));
        Assert.Equal([15], await transaction.Rows<int>(
            Update(s).Set(s.Quantity, Select(Sum(i.Quantity).Cast<int>()).From(i).Where(i.Sku == s.Sku)).Where(s.Sku == "paper").Returning(s.Quantity)));
    });

    [Fact]
    public async Task Several_columns_are_set_from_one_query() => await RolledBack(async transaction =>
    {
        Assert.Equal([(10, "10")], await transaction.Rows<(int, string)>(
            Update(s).Set((s.Quantity, s.Shelf), Select(Max(i.Quantity), Max(i.Price).Cast<int>().Cast<string>()).From(i).Where(i.Sku == s.Sku))
                .Where(s.Sku == "paper").Returning(s.Quantity, s.Shelf)));
        Assert.Equal([(5, "10", 1)], await transaction.Rows<(int, string, int)>(
            Update(s).Set(
                    (s.Quantity, s.Shelf, s.Rank),
                    Select(Min(i.Quantity), Max(i.Price).Cast<int>().Cast<string>(), Literal(1)).From(i).Where(i.Sku == s.Sku))
                .Where(s.Sku == "paper").Returning(s.Quantity, s.Shelf, s.Rank)));
    });

    [Fact]
    public async Task Rows_are_deleted() => await RolledBack(async transaction =>
    {
        Assert.Equal([("pen", 0)], await transaction.Rows<(string, int)>(
            DeleteFrom(s).Using(i).Join(o).On(o.Id == i.OrderId).Where(i.Sku == s.Sku && o.Status == "paid").Returning(s.Sku, s.Quantity)));
        Assert.Equal(1, await transaction.Run(DeleteFrom(s).Where(s.Sku == "paper")));
        Assert.Equal(1, await transaction.Run(DeleteFrom(s)));
    });

    [Fact]
    public async Task Changed_rows_are_returned() => await RolledBack(async transaction =>
    {
        var update = Update(s).Set(s.Quantity, s.Quantity + 1).Where(s.Sku == "toner");

        Assert.Equal([new StockRow("toner", 6, "A2")], await transaction.Rows<StockRow>(update.Returning(new { s.Sku, s.Quantity, s.Shelf })));
        Assert.Equal(["toner"], await transaction.Rows<string>(update.Returning(s.All)));
        Assert.Equal([(7, 8)], await transaction.Rows<(int, int)>(update.Returning(Old(s.Quantity), New(s.Quantity))));
    });

    [Fact]
    public async Task Rows_are_merged() => await RolledBack(async transaction =>
    {
        var delivery = Values(Row("paper", 5), Row("toner", 0), Row("m-ink", 2), Row("m-none", 0))
            .As("delivery", (Sku, Quantity) => new { Sku, Quantity });

        var merge = MergeInto(s)
            .Using(delivery).On(s.Sku == delivery.Columns.Sku)
            .WhenMatched(delivery.Columns.Quantity == 0 || delivery.Columns.Quantity < 0).ThenDelete()
            .WhenMatched().ThenUpdate().Set(s.Quantity, s.Quantity + delivery.Columns.Quantity).Set(s.Shelf, Null)
            .WhenNotMatched(delivery.Columns.Quantity > 0).ThenInsert(s.Sku, s.Quantity).Values(delivery.Columns.Sku, delivery.Columns.Quantity)
            .WhenNotMatched().ThenDoNothing()
            .WhenNotMatchedBySource(s.Quantity == 0).ThenUpdate().Set(s.Shelf, "empty")
            .WhenNotMatchedBySource().ThenDoNothing()
            .Returning(MergeAction(), s.Sku, s.Quantity);

        Assert.Equal(
            [("DELETE", "toner", 5), ("INSERT", "m-ink", 2), ("UPDATE", "paper", 105), ("UPDATE", "pen", 0)],
            (await transaction.Rows<(string, string, int)>(merge)).Order());
    });

    [Fact]
    public async Task Stored_rows_without_a_source_are_deleted_by_a_merge() => await RolledBack(async transaction =>
    {
        var kept = Select(new { s.Sku }).From(new Stock().As("s")).Where(s.Sku == "pen").As("kept");
        var stored = new Stock().As("stored");

        Assert.Equal(2, await transaction.Run(
            MergeInto(stored).Using(kept).On(stored.Sku == kept.Columns.Sku).WhenNotMatchedBySource().ThenDelete().WhenMatched().ThenDoNothing()));
    });

    [Fact]
    public async Task More_than_16_columns_are_inserted_selected_and_returned() => await RolledBack(async transaction =>
    {
        var w = new Wide();

        Assert.Equal([1], await transaction.Rows<int>(
            InsertInto(w, w.C1, w.C2, w.C3, w.C4, w.C5, w.C6, w.C7, w.C8, w.C9, w.C10, w.C11, w.C12, w.C13, w.C14, w.C15, w.C16, w.C17)
                .Values([.. Enumerable.Range(1, 17).Select(number => Literal(number))])
                .Returning(w.C1, w.C2, w.C3, w.C4, w.C5, w.C6, w.C7, w.C8, w.C9, w.C10, w.C11, w.C12, w.C13, w.C14, w.C15, w.C16, w.C17)));
        Assert.Equal([1], await transaction.Rows<int>(
            Select(w.C1, w.C2, w.C3, w.C4, w.C5, w.C6, w.C7, w.C8, w.C9, w.C10, w.C11, w.C12, w.C13, w.C14, w.C15, w.C16, w.C17).From(w)));
    });

    [Fact]
    public void Values_that_do_not_fit_more_than_16_columns_are_refused()
    {
        var w = new Wide();
        var insert = InsertInto(w, w.C1, w.C2, w.C3, w.C4, w.C5, w.C6, w.C7, w.C8, w.C9, w.C10, w.C11, w.C12, w.C13, w.C14, w.C15, w.C16, w.C17);

        Assert.Throws<DesignError>(() => insert.Values(Literal(1)));
        Assert.Throws<DesignError>(() => insert.Values([.. Enumerable.Repeat(Literal("1"), 17)]));
    }

    private sealed record StockRow(string Sku, int Quantity, string Shelf);
}
